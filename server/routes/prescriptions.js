import { Router } from 'express';
import multer from 'multer';
import {
  getPrescriptionById,
  getPrescriptionBySampleKey,
  getSamplePrescriptions,
  insertAuditEvent,
  insertPrescriptionWithItems,
} from '../db/queries.js';
import { evaluatePrescriptionBatch } from '../engine/safetyEngine.js';
import { verifyBlisterStrip } from '../engine/stripMatcher.js';
import { requireDawaVaniKey } from '../middleware/apiKeyAuth.js';
import { synthesizeSpeech } from '../services/sarvamService.js';
import { formatSpokenText } from '../utils/spokenTemplates.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const DEMO_STRIP_FIXTURES = {
  correct_brufen: { brand_name: 'Brufen 400', salt_name: 'Ibuprofen IP 400mg' },
  correct_glycomet: { brand_name: 'Glycomet 500', salt_name: 'Metformin IP 500mg' },
  wrong_glizid: { brand_name: 'Glizid 80', salt_name: 'Gliclazide 80mg' },
};

// Strictly register /samples BEFORE /:id
router.get('/samples', (_req, res, next) => {
  try {
    const prescriptions = getSamplePrescriptions();
    res.json({
      count: prescriptions.length,
      prescriptions,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ ok: false, error: 'Invalid prescription ID' });
    }
    const prescription = getPrescriptionById(Number(req.params.id));
    if (!prescription) {
      return res.status(404).json({ ok: false, error: 'Prescription not found' });
    }
    res.json({ ok: true, prescription });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/scan',
  requireDawaVaniKey,
  upload.single('image'),
  async (req, res, next) => {
    try {
      const language = req.body?.language || 'hi-IN';
      const { sampleKey, prescriptionId } = req.body || {};

      if (prescriptionId || sampleKey) {
        const prescription = prescriptionId
          ? /^\d+$/.test(String(prescriptionId))
            ? getPrescriptionById(Number(prescriptionId))
            : null
          : getPrescriptionBySampleKey(String(sampleKey));

        if (!prescription) {
          return res.status(404).json({ ok: false, error: 'Prescription not found' });
        }

        const spokenText = formatSpokenText(
          'SCAN_SUMMARY',
          { prescription, items: prescription.regimen_items },
          language
        );
        const tts = await synthesizeSpeech(spokenText, language);

        return res.json({
          ok: true,
          prescription,
          spokenText,
          summaryText: spokenText,
          audioBase64: tts.audioBase64,
          audioMimeType: tts.audioMimeType,
          ttsFallback: tts.audioBase64 ? 'sarvam' : 'browser',
        });
      }

      let rawItems = req.body?.items;
      if (typeof rawItems === 'string') {
        try {
          rawItems = JSON.parse(rawItems);
        } catch {
          return res.status(400).json({ ok: false, error: 'Invalid items JSON' });
        }
      }

      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        return res.status(400).json({
          ok: false,
          error:
            'Provide prescription items (brand_name, salt_name, strength, timing) or sampleKey.',
        });
      }

      const clinicName =
        String(req.body?.clinic_name || '').trim() || 'Local OPD Clinic';
      const clinicPhone = String(req.body?.clinic_phone || '').trim() || null;

      const evaluatedItems = evaluatePrescriptionBatch(rawItems, clinicPhone);
      const saved = insertPrescriptionWithItems(
        {
          label: `${clinicName} Prescription`,
          clinic_name: clinicName,
          clinic_phone: clinicPhone,
          language,
        },
        evaluatedItems
      );

      for (const item of saved.regimen_items) {
        if (item.status === 'NEEDS_VERIFICATION') {
          insertAuditEvent(saved.id, 'LOW_CONFIDENCE_REFUSAL', {
            regimen_item_id: item.id,
            brand_name: item.brand_name,
            ocr_confidence: item.ocr_confidence,
            risk_tier: item.risk_tier,
          });
        }
      }

      const spokenText = formatSpokenText(
        'SCAN_SUMMARY',
        { prescription: saved, items: saved.regimen_items },
        language
      );
      const tts = await synthesizeSpeech(spokenText, language);

      return res.json({
        ok: true,
        prescription: saved,
        spokenText,
        summaryText: spokenText,
        audioBase64: tts.audioBase64,
        audioMimeType: tts.audioMimeType,
        ttsFallback: tts.audioBase64 ? 'sarvam' : 'browser',
        dpdpImageAttached: Boolean(req.file),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/verify-strip',
  requireDawaVaniKey,
  upload.single('image'),
  async (req, res, next) => {
    try {
      const language = req.body?.language || 'hi-IN';
      const rawRxId = req.body?.prescriptionId;
      if (!rawRxId || !/^\d+$/.test(String(rawRxId))) {
        return res.status(400).json({ ok: false, error: 'Valid prescriptionId is required' });
      }

      const prescription = getPrescriptionById(Number(rawRxId));
      if (!prescription) {
        return res.status(404).json({ ok: false, error: 'Prescription not found' });
      }

      let foilInput = null;
      if (
        req.body?.demoFixture &&
        DEMO_STRIP_FIXTURES[req.body.demoFixture]
      ) {
        foilInput = DEMO_STRIP_FIXTURES[req.body.demoFixture];
      } else if (req.body?.salt_name || req.body?.brand_name) {
        foilInput = {
          brand_name: String(req.body.brand_name || '').trim(),
          salt_name: String(req.body.salt_name || '').trim(),
        };
      } else if (req.body?.foilText) {
        foilInput = String(req.body.foilText);
      } else {
        return res.status(400).json({
          ok: false,
          error: 'Provide demoFixture, foilText, or brand_name/salt_name.',
        });
      }

      const matchResult = verifyBlisterStrip(
        prescription.id,
        foilInput,
        prescription.regimen_items
      );
      const spokenText = formatSpokenText(
        matchResult.action,
        {
          matchedItem: matchResult.matchedItem,
          detectedSalt: matchResult.detectedSalt,
        },
        language
      );
      const tts = await synthesizeSpeech(spokenText, language);

      return res.json({
        ok: true,
        ...matchResult,
        spokenText,
        audioBase64: tts.audioBase64,
        audioMimeType: tts.audioMimeType,
        ttsFallback: tts.audioBase64 ? 'sarvam' : 'browser',
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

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
import {
  extractBlisterStripFromImage,
  extractPrescriptionFromImage,
} from '../services/geminiService.js';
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

router.post('/scan', upload.single('image'), async (req, res, next) => {
  try {
    const language = req.body?.language || 'hi-IN';
    const { sampleKey, prescriptionId } = req.body || {};

    // Demo-mode / pre-seeded sample activation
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

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: 'Provide an uploaded prescription image, sampleKey, or prescriptionId.',
      });
    }

    const extracted = await extractPrescriptionFromImage(
      req.file.buffer,
      req.file.mimetype
    );
    if (extracted.keyMissing) {
      return res.status(200).json({
        ok: false,
        keyMissing: true,
        errorCode: extracted.errorCode,
        message: extracted.message,
      });
    }
    if (extracted.error) {
      return res.status(422).json({
        ok: false,
        error: true,
        errorCode: extracted.errorCode,
        message: extracted.message,
      });
    }

    const evaluatedItems = evaluatePrescriptionBatch(
      extracted.items,
      extracted.clinic_phone
    );
    const saved = insertPrescriptionWithItems(
      {
        label: `${extracted.clinic_name} Prescription`,
        clinic_name: extracted.clinic_name,
        clinic_phone: extracted.clinic_phone || null,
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
    });
  } catch (error) {
    next(error);
  }
});

router.post('/verify-strip', upload.single('image'), async (req, res, next) => {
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

    if (req.file) {
      const extracted = await extractBlisterStripFromImage(
        req.file.buffer,
        req.file.mimetype
      );
      if (extracted.keyMissing) {
        return res.status(200).json({
          ok: false,
          keyMissing: true,
          errorCode: extracted.errorCode,
          message: extracted.message,
        });
      }
      if (extracted.error) {
        return res.status(422).json({
          ok: false,
          error: true,
          errorCode: extracted.errorCode,
          message: extracted.message,
        });
      }
      foilInput = {
        brand_name: extracted.brand_name,
        salt_name: extracted.salt_name,
      };
    } else if (
      req.body?.demoFixture &&
      DEMO_STRIP_FIXTURES[req.body.demoFixture]
    ) {
      foilInput = DEMO_STRIP_FIXTURES[req.body.demoFixture];
    } else if (req.body?.foilText) {
      foilInput = String(req.body.foilText);
    } else {
      return res.status(400).json({
        ok: false,
        error: 'Provide an uploaded strip image, demoFixture, or foilText.',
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
});

export default router;

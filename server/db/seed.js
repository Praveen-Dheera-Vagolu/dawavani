export const SAMPLE_PRESCRIPTIONS = [
  {
    sample_key: 'sample_janya_opd',
    label: 'Fever & Acidity OPD (Missing Timing)',
    clinic_name: 'Janya Hospital OPD',
    clinic_phone: '+91-40-27891011',
    language: 'hi',
    items: [
      {
        brand_name: 'Tab Pan-D',
        salt_name: 'pantoprazole + domperidone',
        strength: '40mg',
        appearance: 'yellow capsule',
        aliases: 'peeli goli,yellow capsule,gas,acidity,pet jalan,pan-d',
        meal_window: 'BEFORE_NASHTA',
        timing_source: 'PHARMACOLOGY_FALLBACK',
        instruction_en: 'Take 1 yellow capsule 30 minutes before morning breakfast with water.',
        instruction_hi: 'Subah chai aur nashte se 30 minute pehle khali pet paani ke saath lein.',
        instruction_te: 'Podduna tiffin ki ara ganta mundu khali kaduputho neellatho vesukondi.',
        food_warning: 'Take 30 mins before morning tea or breakfast on an empty stomach.',
        ocr_confidence: 94,
        risk_tier: 'LOW',
        status: 'VERIFIED',
      },
      {
        brand_name: 'Tab Ibuprofen',
        salt_name: 'ibuprofen',
        strength: '400mg',
        appearance: 'pink oval tablet',
        aliases: 'bukhar,dard,fever,pain,gulabi goli,brufen',
        meal_window: 'AFTER_DOPAHAR',
        timing_source: 'PRESCRIPTION',
        instruction_en: 'Take 1 pink tablet strictly after lunch with water.',
        instruction_hi: 'Dopahar ka khana khane ke turant baad paani ke saath lein, khali pet bilkul na lein.',
        instruction_te: 'Madhyahnam bhojanam tarvata matrame neellatho vesukondi, khali kaduputho veyakandi.',
        food_warning: 'Never take on an empty stomach; take strictly after a full meal.',
        ocr_confidence: 91,
        risk_tier: 'MODERATE',
        status: 'VERIFIED',
      },
    ],
  },
  {
    sample_key: 'sample_apollo_chronic',
    label: 'Diabetes & Steroid Slip (Double-Dose & High-Risk Check)',
    clinic_name: 'Apollo Clinic Hyderabad',
    clinic_phone: '+91-40-23456789',
    language: 'hi',
    items: [
      {
        brand_name: 'Tab Glycomet',
        salt_name: 'metformin',
        strength: '500mg',
        appearance: 'round white tablet',
        aliases: 'sugar,safed goli,white tablet,madhumeh,glycomet,sugar matra',
        meal_window: 'AFTER_NASHTA',
        timing_source: 'PRESCRIPTION',
        instruction_en: 'Take 1 round white tablet right after morning breakfast.',
        instruction_hi: 'Subah nashte ke turant baad ek safed goli paani ke saath lein.',
        instruction_te: 'Podduna tiffin tarvata ventane oka tella tablet vesukondi.',
        food_warning: 'Take immediately after breakfast to prevent stomach upset or low sugar.',
        ocr_confidence: 96,
        risk_tier: 'MODERATE',
        status: 'VERIFIED',
      },
      {
        brand_name: 'Tab Prednisolone',
        salt_name: 'prednisolone',
        strength: '10mg',
        appearance: 'small flat white tablet',
        aliases: 'steroid,sujan,swelling,prednisolone,wapu',
        meal_window: 'UNRESOLVED',
        timing_source: 'BLOCKED',
        instruction_en: 'Dosage unclear on slip. Please call +91-40-23456789 before taking this medicine.',
        instruction_hi: 'Doctor ki likhavat saaf nahi hai aur yeh tez dawai hai. Lene se pehle clinic (+91-40-23456789) par phone karein.',
        instruction_te: 'Doctor ratha sarigga kanipinchadam ledu. Ee mandu vesukune mundu clinic (+91-40-23456789) ki call cheyandi.',
        food_warning: 'High-risk steroid with unclear handwritten dosage (68% clarity). Do NOT guess.',
        ocr_confidence: 68,
        risk_tier: 'HIGH',
        status: 'NEEDS_VERIFICATION',
      },
    ],
  },
];

/**
 * Seeds the 2 Round 2 sample prescriptions cleanly (migrating older 3-sample schemas if present).
 */
export function seedSamplePrescriptions(db) {
  const findBySampleKey = db.prepare(
    'SELECT id FROM prescriptions WHERE sample_key = ?'
  );
  const insertPrescription = db.prepare(`
    INSERT INTO prescriptions (sample_key, label, clinic_name, clinic_phone, language)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertRegimenItem = db.prepare(`
    INSERT INTO regimen_items (
      prescription_id, brand_name, salt_name, strength, appearance, aliases,
      meal_window, timing_source, instruction_en, instruction_hi, instruction_te,
      food_warning, ocr_confidence, risk_tier, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertAuditEvent = db.prepare(`
    INSERT INTO audit_events (prescription_id, event_type, details)
    VALUES (?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    // Clean up legacy Round-3 third sample or mismatched Apollo sample if upgrading an existing DB
    const legacyCity = findBySampleKey.get('sample_city_highrisk');
    if (legacyCity) {
      db.prepare('DELETE FROM prescriptions WHERE id = ?').run(legacyCity.id);
    }
    const existingApollo = findBySampleKey.get('sample_apollo_chronic');
    if (existingApollo) {
      const hasPred = db
        .prepare(
          "SELECT id FROM regimen_items WHERE prescription_id = ? AND lower(salt_name) = 'prednisolone'"
        )
        .get(existingApollo.id);
      if (!hasPred) {
        db.prepare('DELETE FROM prescriptions WHERE id = ?').run(existingApollo.id);
      }
    }

    for (const sample of SAMPLE_PRESCRIPTIONS) {
      const existing = findBySampleKey.get(sample.sample_key);
      if (existing) {
        continue;
      }

      const result = insertPrescription.run(
        sample.sample_key,
        sample.label,
        sample.clinic_name,
        sample.clinic_phone,
        sample.language
      );
      const prescriptionId = Number(result.lastInsertRowid);

      for (const item of sample.items) {
        insertRegimenItem.run(
          prescriptionId,
          item.brand_name,
          item.salt_name,
          item.strength,
          item.appearance,
          item.aliases,
          item.meal_window,
          item.timing_source,
          item.instruction_en,
          item.instruction_hi,
          item.instruction_te,
          item.food_warning,
          item.ocr_confidence,
          item.risk_tier,
          item.status
        );
      }

      insertAuditEvent.run(
        prescriptionId,
        'SAMPLE_SEEDED',
        JSON.stringify({
          sample_key: sample.sample_key,
          items_count: sample.items.length,
        })
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

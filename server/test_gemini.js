import 'dotenv/config';
import { generatePrescriptionAssistantReply } from './services/geminiService.js';

const dynamicSampleRx = {
  id: 99,
  clinic_name: 'Sunrise Clinic',
  clinic_phone: '+91-9876543210',
  regimen_items: [
    {
      id: 101,
      brand_name: 'Tab Augmentin 625',
      salt_name: 'amoxicillin + clavulanate',
      strength: '625mg',
      appearance: 'white oval tablet',
      meal_window: 'AFTER_NASHTA',
      status: 'VERIFIED',
      risk_tier: 'MODERATE',
      food_warning: 'Take after breakfast or dinner to avoid stomach upset.',
      instruction_en: 'Take 1 tablet twice daily after meals.',
    },
    {
      id: 102,
      brand_name: 'Tab Montair LC',
      salt_name: 'montelukast + levocetirizine',
      strength: '10mg+5mg',
      appearance: 'small yellow tablet',
      meal_window: 'BEDTIME',
      status: 'VERIFIED',
      risk_tier: 'LOW',
      food_warning: 'May cause mild drowsiness; take at bedtime.',
      instruction_en: 'Take 1 tablet at bedtime.',
    },
  ],
};

const res = await generatePrescriptionAssistantReply({
  query: 'रात को सोने से पहले कौन-सी गोली लेनी है?',
  language: 'hi-IN',
  prescription: dynamicSampleRx,
  doseStatusMap: {},
});

if (!res.ok) {
  console.error('Gemini assistant test failed:', res.error);
  process.exit(1);
}

console.log(`SUCCESS [${res.model}] matchedItem=${res.matchedItem?.brand_name}`);
console.log('Spoken reply:', res.spokenReply);

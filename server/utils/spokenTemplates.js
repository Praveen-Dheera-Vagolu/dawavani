import fs from 'node:fs';

const pharmacologyRules = JSON.parse(
  fs.readFileSync(new URL('../data/pharmacology_rules.json', import.meta.url), 'utf8')
);

const MEAL_PHRASES = {
  BEFORE_NASHTA: {
    hi: 'सुबह चाय और नाश्ते से ३० मिनट पहले खाली पेट',
    te: 'పొద్దున టీ మరియు టిఫిన్ కి అరగంట ముందు ఖాళీ కడుపుతో',
    en: '30 minutes before morning tea or breakfast on an empty stomach',
  },
  AFTER_NASHTA: {
    hi: 'सुबह नाश्ते के तुरंत बाद',
    te: 'పొద్దున టిఫిన్ చేసిన వెంటనే',
    en: 'right after morning breakfast',
  },
  BEFORE_DOPAHAR: {
    hi: 'दोपहर के खाने से पहले',
    te: 'మధ్యాహ్నం భోజనానికి ముందు',
    en: 'before lunch',
  },
  AFTER_DOPAHAR: {
    hi: 'दोपहर के खाने के बाद',
    te: 'మధ్యాహ్నం భోజనం తర్వాత',
    en: 'after lunch',
  },
  BEFORE_RAAT: {
    hi: 'रात के खाने से पहले',
    te: 'రాత్రి భోజనానికి ముందు',
    en: 'before dinner',
  },
  AFTER_RAAT: {
    hi: 'रात के खाने के बाद',
    te: 'రాత్రి భోజనం తర్వాత',
    en: 'after dinner',
  },
  BEDTIME: {
    hi: 'रात को सोने से पहले',
    te: 'రాత్రి పడుకునే ముందు',
    en: 'at bedtime',
  },
  AS_NEEDED: {
    hi: 'जरूरत पड़ने पर डॉक्टर की सलाह अनुसार',
    te: 'అవసరమైనప్పుడు డాక్టర్ సలహా ప్రకారం',
    en: 'only when needed as prescribed',
  },
  UNRESOLVED: {
    hi: 'डॉक्टर से पूछकर',
    te: 'డాక్టర్ ని అడిగి',
    en: 'after confirming with your doctor',
  },
};

function normalizeLang(language = 'hi-IN') {
  const lower = String(language || 'hi-IN').toLowerCase();
  if (lower.startsWith('te')) return 'te';
  if (lower.startsWith('en')) return 'en';
  return 'hi';
}

function getMealPhrase(mealWindow, lang) {
  const entry = MEAL_PHRASES[mealWindow] || MEAL_PHRASES.UNRESOLVED;
  return entry[lang] || entry.en;
}

function lookupRule(saltName) {
  const key = String(saltName || '')
    .trim()
    .toLowerCase()
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/\s+/g, ' ');
  return pharmacologyRules[key] || null;
}

function getNativeFoodTip(item, lang) {
  const rule = lookupRule(item?.salt_name);
  const mealWindow = item?.meal_window;

  if (rule?.avoid_dairy_remedies) {
    if (lang === 'hi') {
      return 'ध्यान रखें: इसे दूध, हल्दी दूध, दही या चाय के साथ न लें। कम से कम २ घंटे का अंतर रखें।';
    }
    if (lang === 'te') {
      return 'జాగ్రత్త: దీనిని పాలు, పసుపు పాలు, పెరుగు లేదా టీ తో కలిపి వేసుకోకండి. కనీసం 2 గంటల గ్యాప్ ఉంచండి.';
    }
    return 'Avoid milk, turmeric milk, curd, tea, or coffee within 2 hours of this medicine.';
  }

  if (mealWindow === 'BEFORE_NASHTA') {
    if (lang === 'hi') {
      return 'इसे खाली पेट सादे पानी के साथ लें और ३० मिनट बाद ही नाश्ता या चाय लें।';
    }
    if (lang === 'te') {
      return 'దీనిని ఖాళీ కడుపుతో మంచి నీళ్ళతో వేసుకుని, 30 నిమిషాల తర్వాతే టిఫిన్ లేదా టీ తాగండి.';
    }
    return 'Take on an empty stomach with plain water and wait 30 minutes before tea or breakfast.';
  }

  if (rule?.category === 'NSAID' || mealWindow === 'AFTER_DOPAHAR' || mealWindow === 'AFTER_NASHTA') {
    if (lang === 'hi') {
      return 'इसे खाली पेट बिल्कुल न लें, हमेशा कुछ खाने या नाश्ते के बाद ही पानी के साथ लें।';
    }
    if (lang === 'te') {
      return 'దీనిని ఖాళీ కడుపుతో అస్సలు వేసుకోకండి; ఎప్పుడూ టిఫిన్ లేదా భోజనం తర్వాత మాత్రమే నీళ్ళతో వేసుకోండి.';
    }
    return 'Never take on an empty stomach; always take after food with a glass of water.';
  }

  if (lang === 'hi') {
    return 'इसे सादे पानी के साथ लें और समय का नियमित ध्यान रखें।';
  }
  if (lang === 'te') {
    return 'దీనిని మంచి నీళ్ళతో వేసుకోండి మరియు ప్రతి రోజు ఒకే సమయం పాటించండి.';
  }
  return 'Take with a full glass of plain water at your regular schedule.';
}

/**
 * Formats deterministic clinical actions into native Unicode spoken text
 * (Devanagari for hi-IN, Telugu script for te-IN, English for en-IN).
 */
export function formatSpokenText(actionType, context = {}, language = 'hi-IN') {
  const lang = normalizeLang(language);
  const item = context.matchedItem || context.item || null;
  const medName = item?.brand_name || context.brandName || 'आपकी दवाई';
  const medNameTe = item?.brand_name || context.brandName || 'మీ మందు';
  const medNameEn = item?.brand_name || context.brandName || 'your medicine';
  const clinicPhone = context.clinicPhone || 'अपने क्लिनिक';
  const clinicPhoneTe = context.clinicPhone || 'మీ క్లినిక్';
  const clinicPhoneEn = context.clinicPhone || 'your clinic';

  switch (actionType) {
    case 'SCAN_SUMMARY': {
      const items = context.items || context.prescription?.regimen_items || [];
      const count = items.length;
      const brandList = items
        .slice(0, 4)
        .map((i) => i.brand_name)
        .filter(Boolean)
        .join(', ');
      const flaggedCount = items.filter(
        (i) => i.status === 'NEEDS_VERIFICATION'
      ).length;
      const lasaCount = items.filter((i) => i.status === 'LASA_WARNING').length;

      if (lang === 'hi') {
        let msg = `आपका पर्चा सुरक्षित कर लिया गया है। इसमें ${count} दवाइयाँ${brandList ? ` (${brandList})` : ''} दर्ज की गई हैं।`;
        if (flaggedCount > 0) {
          msg += ` सावधान: ${flaggedCount} दवाई की लिखावट साफ नहीं है, लेने से पहले क्लिनिक पर फोन करके पक्का करें।`;
        } else if (lasaCount > 0) {
          msg += ` कृपया लेने से पहले पत्ते पर दवाई का नाम ध्यान से जांच लें।`;
        }
        return msg;
      }
      if (lang === 'te') {
        let msg = `మీ మందుల చీటీ సేవ్ చేయబడింది. ఇందులో ${count} మందులు${brandList ? ` (${brandList})` : ''} నమోదయ్యాయి.`;
        if (flaggedCount > 0) {
          msg += ` జాగ్రత్త: ${flaggedCount} మందు వివరాలు స్పష్టంగా లేవు, వేసుకునే ముందు క్లినిక్ కు కాల్ చేసి నిర్ధారించుకోండి.`;
        } else if (lasaCount > 0) {
          msg += ` వేసుకునే ముందు స్ట్రిప్ మీద పేరు జాగ్రత్తగా చూసుకోండి.`;
        }
        return msg;
      }
      let msgEn = `Your prescription has been saved with ${count} medicine${count === 1 ? '' : 's'}${brandList ? ` (${brandList})` : ''}.`;
      if (flaggedCount > 0) {
        msgEn += ` Warning: ${flaggedCount} item${flaggedCount === 1 ? '' : 's'} need clinic verification before taking.`;
      }
      return msgEn;
    }

    case 'STRIP_MATCH': {
      const salt = item?.salt_name || context.detectedSalt || '';
      if (lang === 'hi') {
        return `पत्ता बिल्कुल सही है! इसमें ${salt} है, जो आपके पर्चे की ${medName} से मेल खाता है।`;
      }
      if (lang === 'te') {
        return `ఈ స్ట్రిప్ సరైనదే! ఇందులో ${salt} ఉంది, ఇది మీ చీటీలోని ${medNameTe} తో సరిపోయింది.`;
      }
      return `Strip verified! It contains ${salt}, matching ${medNameEn} on your prescription.`;
    }

    case 'STRIP_MISMATCH_ALERT': {
      const detected = context.detectedSalt || 'अज्ञात दवाई';
      const detectedTe = context.detectedSalt || 'తెలియని మందు';
      const detectedEn = context.detectedSalt || 'unknown medicine';
      if (lang === 'hi') {
        return `सावधान! यह पत्ता (${detected}) आपके पर्चे में नहीं है। बिना डॉक्टर से पूछे यह गोली बिल्कुल न खाएं।`;
      }
      if (lang === 'te') {
        return `జాగ్రత్త! ఈ స్ట్రిప్ (${detectedTe}) మీ మందుల చీటీలో లేదు. డాక్టర్ ను అడగకుండా ఈ మాత్ర అస్సలు వేసుకోకండి.`;
      }
      return `Warning! This strip (${detectedEn}) is not on your prescription. Do not take it without asking your doctor.`;
    }

    case 'DOSE_LOGGED': {
      const mealText = getMealPhrase(context.mealWindow || item?.meal_window, lang);
      if (lang === 'hi') {
        return `शाबाश! ${medName} की खुराक (${mealText}) आज के लिए दर्ज कर ली गई है।`;
      }
      if (lang === 'te') {
        return `మంచిది! ${medNameTe} మోతాదు (${mealText}) ఈ రోజు కోసం నమోదు చేయబడింది.`;
      }
      return `Great! Logged ${medNameEn} for ${mealText} today.`;
    }

    case 'BLOCK_DOUBLE_DOSE': {
      const mealText = getMealPhrase(context.mealWindow || item?.meal_window, lang);
      const prevTime = context.previousTakenAt || '';
      if (lang === 'hi') {
        return `रुकिए! आपने ${medName} की खुराक (${mealText}) आज पहले ही${prevTime ? ` (${prevTime})` : ''} ले ली है। दोबारा गोली बिल्कुल न लें।`;
      }
      if (lang === 'te') {
        return `ఆగండి! మీరు ఈ రోజు ${medNameTe} మాత్ర (${mealText}) ఇప్పటికే${prevTime ? ` (${prevTime})` : ''} వేసుకున్నారు. మళ్ళీ వేసుకోకండి.`;
      }
      return `Stop! You already took ${medNameEn} (${mealText}) today${prevTime ? ` at ${prevTime}` : ''}. Do not take a double dose.`;
    }

    case 'CALL_CLINIC': {
      if (context.reason === 'SIDE_EFFECT') {
        if (lang === 'hi') {
          return `कृपया तुरंत सावधान हो जाएं। यदि आपको घबराहट, चक्कर, सूजन या पेट में तेज जलन हो रही है, तो अपने क्लिनिक (${clinicPhone}) पर अभी फोन करें।`;
        }
        if (lang === 'te') {
          return `దయచేసి వెంటనే జాగ్రత్త వహించండి. మీకు కళ్ళు తిరగడం, వాపు, వాంతి లేదా కడుపులో మంట అనిపిస్తే, వెంటనే మీ క్లినిక్ (${clinicPhoneTe}) కు కాల్ చేయండి.`;
        }
        return `Please stay safe. Since you mentioned a possible side effect, call ${clinicPhoneEn} right away before taking any further dose.`;
      }

      if (lang === 'hi') {
        return `सावधान! ${medName} की सही खुराक या समय पर्चे पर साफ नहीं है। अपने मन से न लें, कृपया पहले क्लिनिक (${clinicPhone}) पर फोन करके पक्का करें।`;
      }
      if (lang === 'te') {
        return `జాగ్రత్త! ${medNameTe} సరైన మోతాదు చీటీలో స్పష్టంగా లేదు. సొంతంగా వేసుకోకండి, దయచేసి ముందుగా క్లినిక్ (${clinicPhoneTe}) కు కాల్ చేసి అడగండి.`;
      }
      return `Warning! Dosage or timing for ${medNameEn} is unclear. Do not guess; please call ${clinicPhoneEn} before taking it.`;
    }

    case 'TIMING_GUIDANCE': {
      const mealText = getMealPhrase(item?.meal_window, lang);
      const customNote =
        lang === 'hi'
          ? item?.instruction_hi
          : lang === 'te'
            ? item?.instruction_te
            : item?.instruction_en;
      if (lang === 'hi') {
        return `${medName}${item?.appearance ? ` (${item.appearance})` : ''} को ${mealText} पानी के साथ लेना है।${customNote ? ` ${customNote}` : ''}`;
      }
      if (lang === 'te') {
        return `${medNameTe}${item?.appearance ? ` (${item.appearance})` : ''} ను ${mealText} నీళ్ళతో వేసుకోవాలి.${customNote ? ` ${customNote}` : ''}`;
      }
      return `Take ${medNameEn}${item?.appearance ? ` (${item.appearance})` : ''} ${mealText} with water.${customNote ? ` ${customNote}` : ''}`;
    }

    case 'FOOD_GUIDANCE': {
      const mealText = getMealPhrase(item?.meal_window, lang);
      const tip = getNativeFoodTip(item, lang);
      if (lang === 'hi') {
        return `${medName} को ${mealText} लेना है। ${tip}`;
      }
      if (lang === 'te') {
        return `${medNameTe} ను ${mealText} వేసుకోవాలి. ${tip}`;
      }
      return `Take ${medNameEn} ${mealText}. ${tip}`;
    }

    case 'MEDICINE_OVERVIEW': {
      const mealText = getMealPhrase(item?.meal_window, lang);
      const tip = getNativeFoodTip(item, lang);
      const takenPrefix = context.alreadyTakenToday
        ? lang === 'hi'
          ? 'आप यह दवाई आज पहले ही ले चुके हैं। '
          : lang === 'te'
            ? 'మీరు ఈ మందును ఈరోజు ఇప్పటికే వేసుకున్నారు. '
            : 'You have already logged this medicine today. '
        : '';
      if (lang === 'hi') {
        return `${takenPrefix}${medName} (${item?.salt_name || ''}${item?.appearance ? `, ${item.appearance}` : ''}) को ${mealText} लेना है। ${tip}`;
      }
      if (lang === 'te') {
        return `${takenPrefix}${medNameTe} (${item?.salt_name || ''}${item?.appearance ? `, ${item.appearance}` : ''}) ను ${mealText} వేసుకోవాలి. ${tip}`;
      }
      return `${takenPrefix}${medNameEn} (${item?.salt_name || ''}${item?.appearance ? `, ${item.appearance}` : ''}): take ${mealText}. ${tip}`;
    }

    case 'SAFE_TO_TAKE': {
      const mealText = getMealPhrase(item?.meal_window, lang);
      if (lang === 'hi') {
        return `हाँ, आपने आज ${medName} की यह खुराक अभी तक नहीं ली है। आप इसे ${mealText} ले सकते हैं।`;
      }
      if (lang === 'te') {
        return `అవును, మీరు ఈ రోజు ${medNameTe} మోతాదు ఇంకా వేసుకోలేదు. మీరు దీనిని ${mealText} వేసుకోవచ్చు.`;
      }
      return `Yes, you have not logged ${medNameEn} for this window today. You can take it ${mealText}.`;
    }

    case 'NOISE_RETRY': {
      if (lang === 'hi') {
        return 'आपकी आवाज़ साफ सुनाई नहीं दी। कृपया माइक का बटन दबाकर धीरे से दोबारा बोलें।';
      }
      if (lang === 'te') {
        return 'మీ మాట స్పష్టంగా వినిపించలేదు. దయచేసి మైక్ బటన్ నొక్కి మళ్ళీ నెమ్మదిగా చెప్పండి.';
      }
      return 'I could not hear you clearly. Please tap the mic button and speak slowly.';
    }

    case 'CLARIFY':
    default: {
      if (lang === 'hi') {
        return 'कृपया गोली का रंग जैसे पीली, सफेद या गुलाबी बताएं, या दवाई का पत्ता कैमरे के सामने दिखाएं।';
      }
      if (lang === 'te') {
        return 'దయచేసి మాత్ర రంగు పసుపు, తెలుపు లేదా గులాబీ చెప్పండి, లేదా మందుల స్ట్రిప్ ను కెమెరాకు చూపించండి.';
      }
      return 'Please tell me the pill color (yellow, white, pink) or hold the medicine strip in front of the camera.';
    }
  }
}

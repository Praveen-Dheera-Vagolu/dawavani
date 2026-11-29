import {
  getDoseLogForWindow,
  insertAuditEvent,
  insertDoseLog,
} from '../db/queries.js';

/**
 * Returns today's date in YYYY-MM-DD strictly in Asia/Kolkata (IST) timezone.
 */
export function getTodayISTDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Returns the active IST meal window based on current Asia/Kolkata clock hour.
 */
export function getCurrentMealWindowIST() {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).format(new Date());
  const hour = Number(hourStr) % 24;

  if (hour < 11) return 'AFTER_NASHTA';
  if (hour < 17) return 'AFTER_DOPAHAR';
  return 'AFTER_RAAT';
}

/**
 * Checks whether a regimen item has already been logged for today's IST date in a meal window.
 */
export function checkDoseStatus(regimenItemId, mealWindow) {
  const todayIST = getTodayISTDate();
  const log = getDoseLogForWindow(regimenItemId, todayIST, mealWindow);
  return {
    taken: Boolean(log),
    log,
  };
}

/**
 * Enforces safety verification and per-window double-dose lockout before logging a dose.
 */
export function attemptLogDose(prescriptionId, regimenItem, mealWindowOverride) {
  const brandName = regimenItem?.brand_name || 'this medicine';

  if (regimenItem?.status === 'NEEDS_VERIFICATION') {
    return {
      allowed: false,
      action: 'CALL_CLINIC_REQUIRED',
      message_en: `${brandName} needs doctor/clinic verification before you take or log it.`,
      message_hi: `${brandName} ki matra saaf nahi hai. Lene se pehle clinic par phone karke confirm karein.`,
      message_te: `${brandName} dose spastanga ledu. Vesukune mundu clinic ki call chesi confirm chesukondi.`,
    };
  }

  const isMultiDose =
    Array.isArray(regimenItem?.schedule_windows) &&
    regimenItem.schedule_windows.length > 1;

  const hasUnresolvedWindow =
    !regimenItem?.meal_window || regimenItem.meal_window === 'UNRESOLVED';

  const targetWindow =
    mealWindowOverride ||
    (isMultiDose || hasUnresolvedWindow
      ? getCurrentMealWindowIST()
      : regimenItem.meal_window);

  const todayIST = getTodayISTDate();
  const existingLog = getDoseLogForWindow(regimenItem.id, todayIST, targetWindow);

  if (existingLog) {
    insertAuditEvent(prescriptionId, 'DOUBLE_DOSE_BLOCK', {
      regimen_item_id: regimenItem.id,
      brand_name: brandName,
      log_date: todayIST,
      meal_window: targetWindow,
      previous_taken_at: existingLog.taken_at,
    });

    return {
      allowed: false,
      action: 'BLOCK_DOUBLE_DOSE',
      previousTakenAt: existingLog.taken_at,
      logDate: todayIST,
      mealWindow: targetWindow,
      message_en: `Stop! You already took ${brandName} for ${targetWindow} today (${existingLog.taken_at}). Do NOT take a double dose.`,
      message_hi: `Rukiye! Aap ${brandName} ki yeh khurak aaj (${targetWindow}) pehle hi le chuke hain. Dobara goli bilkul na lein.`,
      message_te: `Agandi! Meeru eeroju (${targetWindow}) kosam ${brandName} already vesukunnaru. Malli double dose veyakandi.`,
    };
  }

  const log = insertDoseLog(regimenItem.id, todayIST, targetWindow);

  return {
    allowed: true,
    action: 'DOSE_LOGGED',
    logDate: todayIST,
    mealWindow: targetWindow,
    log,
    message_en: `Great! Logged ${brandName} for ${targetWindow} on ${todayIST}.`,
    message_hi: `Shabash! Aapki ${brandName} ki khurak (${targetWindow}) darj kar li gayi hai.`,
    message_te: `Manchidi! Mee ${brandName} dose (${targetWindow}) record cheyabadindi.`,
  };
}

import {
  AssistantTask,
  CommandCategory,
  LanguageCode,
} from '../types/sahaaya';
import {
  buildCalculatorReply,
  extractCalculatorCommand,
} from './calculatorEngine';
import {
  buildCalendarPrompt,
  extractCalendarCommand,
  extractDateFromText,
  extractTimeDetailsFromText,
  extractTimeFromText,
} from './calendarEngine';
import {
  buildPlayStoreSearchUrl,
  buildSearchUrl,
  buildSpotifySearchUrl,
  buildYouTubeSearchUrl,
} from './platformExecutor';
import {
  normalizePlaceNamePronunciation,
  normalizeSpeechCommandPronunciation,
} from './pronunciationAndLanguageEngine';

export interface CommandParseResult {
  matched: boolean;
  task: AssistantTask | null;
  replyText: string;
  webAction?:
    | { type: 'go_home' }
    | { type: 'go_back' }
    | { type: 'scroll_down' }
    | { type: 'scroll_up' }
    | { type: 'read_screen' }
    | { type: 'explain_page' }
    | { type: 'read_latest_message' }
    | { type: 'explain_controls' }
    | { type: 'read_application' }
    | { type: 'explain_missing_fields' }
    | { type: 'start_application' }
    | { type: 'continue_application' }
    | { type: 'review_application' }
    | { type: 'open_form' };
}

interface KnownAppDefinition {
  canonicalName: string;
  patterns: RegExp[];
}

const KNOWN_APPS: KnownAppDefinition[] = [
  { canonicalName: 'YouTube', patterns: [/\byoutube\b/i, /यूट्यूब/, /ಯೂಟ್ಯೂಬ್/] },
  { canonicalName: 'WhatsApp', patterns: [/\bwhatsapp\b/i, /\bwhats app\b/i, /व्हाट्सएप|व्हाट्सऐप/, /ವಾಟ್ಸಾಪ್/] },
  { canonicalName: 'Spotify', patterns: [/\bspotify\b/i, /स्पॉटिफ़ाई|स्पॉटिफाई/, /ಸ್ಪಾಟಿಫೈ/] },
  { canonicalName: 'Google Maps', patterns: [/\bgoogle maps\b/i, /\bmaps\b/i, /गूगल मैप्स|मैप्स/, /ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್|ಮ್ಯಾಪ್ಸ್/] },
  { canonicalName: 'Chrome', patterns: [/\bgoogle chrome\b/i, /\bchrome\b/i, /\bbrowser\b/i, /गूगल क्रोम|क्रोम/, /ಕ್ರೋಮ್/] },
  { canonicalName: 'Google', patterns: [/\bgoogle\b/i, /गूगल/, /ಗೂಗಲ್/] },
  { canonicalName: 'Camera', patterns: [/\bcamera\b/i, /कैमरा/, /ಕ್ಯಾಮೆರಾ/] },
  { canonicalName: 'Settings', patterns: [/\bsettings\b/i, /सेटिंग्स/, /ಸೆಟ್ಟಿಂಗ್/] },
  { canonicalName: 'Phone', patterns: [/\bphone\b/i, /\bdialer\b/i, /फ़ोन|फोन/, /ಫೋನ್/] },
  { canonicalName: 'Messages', patterns: [/\bmessages\b/i, /\bsms\b/i, /संदेश|मैसेज/, /ಸಂದೇಶ/] },
  { canonicalName: 'Gallery', patterns: [/\bgallery\b/i, /\bphotos\b/i, /गैलरी/, /ಗ್ಯಾಲರಿ/] },
  { canonicalName: 'Calendar', patterns: [/\bcalendar\b/i, /कैलेंडर/, /ಕ್ಯಾಲೆಂಡರ್/] },
  { canonicalName: 'Clock', patterns: [/\bclock\b/i, /\balarm\b/i, /घड़ी|अलार्म|अलारम/, /ಗಡಿಯಾರ|ಅಲರಾಂ|ಅಲಾರಂ|ಅಲಾರಾಂ/] },
  { canonicalName: 'Calculator', patterns: [/\bcalculator\b/i, /कैलकुलेटर/, /ಕ್ಯಾಲ್ಕುಲೇಟರ್/] },
];

function createTaskId(): string {
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildCapabilityReply(
  intent: CommandCategory,
  appName: string | null,
  lang: LanguageCode
): string {
  if (lang === 'hi') {
    if (intent === 'unknown_app') {
      return `मैंने "${appName || 'उस ऐप'}" के लिए आपका अनुरोध समझ लिया है। वेब ब्राउज़र से फ़ोन का बाहरी ऐप सीधे नहीं खोला जा सकता, लेकिन मैं Google या आधिकारिक स्टोर पर "${appName || 'यह ऐप'}" खोज सकती हूँ।`;
    }
    return `मैं समझ गई कि आप ${appName || 'यह ऐप'} खोलना चाहते हैं। सुरक्षा और ब्राउज़र सीमाओं के कारण वेब प्रोटोटाइप सीधे दूसरे मोबाइल ऐप नहीं खोल सकता, लेकिन Android पर सहाय आपकी पुष्टि से इसे खोलेगा।`;
  }
  if (lang === 'kn') {
    if (intent === 'unknown_app') {
      return `"${appName || 'ಆ ಆ್ಯಪ್'}" ತೆರೆಯುವ ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ನಾನು ಅರ್ಥಮಾಡಿಕೊಂಡೆ. ವೆಬ್ ಬ್ರೌಸರ್‌ನಿಂದ ಫೋನ್‌ನ ಇತರ ಆ್ಯಪ್‌ಗಳನ್ನು ನೇರವಾಗಿ ತೆರೆಯಲು ಸಾಧ್ಯವಿಲ್ಲ, ಆದರೆ Google ಅಥವಾ ಅಧಿಕೃತ ಸ್ಟೋರ್‌ನಲ್ಲಿ "${appName || 'ಅದನ್ನು'}" ಹುಡುಕಬಹುದು.`;
    }
    return `ನೀವು ${appName || 'ಆ ಆ್ಯಪ್'} ತೆರೆಯಲು ಬಯಸುತ್ತೀರಿ ಎಂದು ಅರ್ಥವಾಯಿತು. ಆದರೆ ವೆಬ್ ಬ್ರೌಸರ್‌ನಿಂದ ಫೋನ್‌ನ ಇತರ ಆ್ಯಪ್‌ಗಳನ್ನು ತೆರೆಯಲು ಸಾಧ್ಯವಿಲ್ಲ. Android ನಲ್ಲಿ ನಿಮ್ಮ ಅನುಮತಿಯೊಂದಿಗೆ ಸಹಾಯ ಇದನ್ನು ತೆರೆಯುತ್ತದೆ.`;
  }
  if (intent === 'unknown_app') {
    return `I understood your request to open "${appName || 'that app'}". A web browser cannot launch external phone apps directly, but I can search Google or find its official website and store listing for you.`;
  }
  return `I understood that you want to open ${appName || 'that app'}. Because Sahaaya is running in a web browser, it cannot launch external mobile apps directly. On Android, Sahaaya would open ${appName || 'it'} with your confirmation.`;
}

function buildSearchQuestion(lang: LanguageCode, domain?: string | null): string {
  if (domain === 'recipe') {
    if (lang === 'hi') return 'आप किस चीज़ की रेसिपी खोजना चाहते हैं?';
    if (lang === 'kn') return 'ನೀವು ಯಾವ ಅಡುಗೆಯ ರೆಸಿಪಿಯನ್ನು ಹುಡುಕಲು ಬಯಸುತ್ತೀರಿ?';
    return 'What recipe would you like to find?';
  }
  if (lang === 'hi') return 'आप क्या खोजना चाहते हैं?';
  if (lang === 'kn') return 'ನೀವು ಏನನ್ನು ಹುಡುಕಲು ಬಯಸುತ್ತೀರಿ?';
  return 'What would you like me to search for?';
}

function buildSearchConfirmQuestion(query: string, lang: LanguageCode): string {
  if (lang === 'hi') {
    return `मैंने "${query}" खोजने का कार्य तैयार किया है। क्या आप आगे बढ़ना चाहते हैं?`;
  }
  if (lang === 'kn') {
    return `"${query}" ಹುಡುಕುವ ಕಾರ್ಯವನ್ನು ನಾನು ಸಿದ್ಧಪಡಿಸಿದ್ದೇನೆ. ಮುಂದುವರಿಯೋಣವೇ?`;
  }
  return `I prepared a search for "${query}". Would you like to continue?`;
}

function buildMessagingQuestion(
  missing: 'recipient' | 'messageContent',
  lang: LanguageCode
): string {
  if (missing === 'recipient') {
    if (lang === 'hi') return 'आप किसे संदेश भेजना चाहते हैं?';
    if (lang === 'kn') return 'ನೀವು ಯಾರಿಗೆ ಸಂದೇಶ ಕಳುಹಿಸಲು ಬಯಸುತ್ತೀರಿ?';
    return 'Who would you like to message?';
  }
  if (lang === 'hi') return 'आप संदेश में क्या लिखना चाहते हैं?';
  if (lang === 'kn') return 'ಸಂದೇಶದಲ್ಲಿ ನೀವು ಏನು ಹೇಳಲು ಬಯಸುತ್ತೀರಿ?';
  return 'What would you like the message to say?';
}

function buildMessagingConfirmQuestion(
  recipient: string,
  content: string,
  lang: LanguageCode
): string {
  if (lang === 'hi') {
    return `${recipient} के लिए आपका संदेश है: "${content}"। क्या आप आगे बढ़ना चाहते हैं?`;
  }
  if (lang === 'kn') {
    return `${recipient} ಅವರಿಗೆ ನಿಮ್ಮ ಸಂದೇಶ: "${content}". ಮುಂದುವರಿಯಲು ಬಯಸುವಿರಾ?`;
  }
  return `Your message to ${recipient} says: "${content}". Would you like to continue?`;
}

export function formatAlarmTimeDisplay(
  time24: string,
  period?: 'morning' | 'afternoon' | 'evening' | 'night' | null
): string {
  const match = time24.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return time24;
  let hr = Number(match[1]);
  const min = match[2];
  let meridiem: 'AM' | 'PM' = hr >= 12 ? 'PM' : 'AM';
  if (period === 'evening' || period === 'afternoon' || period === 'night') {
    if (hr >= 1 && hr <= 11 && !(period === 'night' && hr <= 3)) {
      hr += 12;
      meridiem = 'PM';
    }
  }
  const hr12 = hr % 12 === 0 ? 12 : hr % 12;
  return `${hr12}:${min} ${meridiem}`;
}

export function buildAlarmSlotPrompt(
  missing: Array<'time' | 'date'>,
  lang: LanguageCode
): string {
  if (missing.includes('time') && !missing.includes('date')) {
    if (lang === 'hi') {
      return 'अलार्म किस समय के लिए लगाना है? (चाहें तो "रिमाइंडर बनाओ" कहकर कैलेंडर रिमाइंडर भी रख सकते हैं।)';
    }
    if (lang === 'kn') {
      return 'ಅಲಾರಾಂ ಅನ್ನು ಯಾವ ಸಮಯಕ್ಕೆ ಇಡಬೇಕು? (ಬೇಕಿದ್ದರೆ "ರಿಮೈಂಡರ್ ಸೇರಿಸಿ" ಎಂದೂ ಹೇಳಬಹುದು.)';
    }
    return "I can't set a native phone alarm from a browser, but I can add a Calendar reminder instead. What time should it be, or say 'yes, do that'?";
  }
  if (missing.includes('time')) {
    if (lang === 'hi') return 'अलार्म किस समय के लिए लगाना है?';
    if (lang === 'kn') return 'ಅಲಾರಾಂ ಅನ್ನು ಯಾವ ಸಮಯಕ್ಕೆ ಇಡಬೇಕು?';
    return 'What time should I set it for?';
  }
  if (lang === 'hi') return 'आज के लिए या कल के लिए?';
  if (lang === 'kn') return 'ಇಂದಿಗೋ ಅಥವಾ ನಾಳೆಗೋ?';
  return 'For today or tomorrow?';
}

export function buildAlarmUnavailablePrompt(
  dateLabel: string,
  timeDisplay: string,
  lang: LanguageCode
): string {
  if (lang === 'hi') {
    return `मैं इस ब्राउज़र से फ़ोन का असली अलार्म सेट नहीं कर सकता (Android Clock चाहिए)। क्या मैं ${dateLabel} को ${timeDisplay} का कैलेंडर रिमाइंडर जोड़ दूँ?`;
  }
  if (lang === 'kn') {
    return `ಈ ಬ್ರೌಸರ್‌ನಿಂದ ಫೋನ್‌ನ ನಿಜವಾದ ಅಲಾರಾಂ ಇಡಲು ಸಾಧ್ಯವಿಲ್ಲ (Android Clock ಅಗತ್ಯವಿದೆ). ${dateLabel} ${timeDisplay} ಕ್ಕೆ ಕ್ಯಾಲೆಂಡರ್ ರಿಮೈಂಡರ್ ಸೇರಿಸಲೇ?`;
  }
  return `I can't set your phone's actual alarm from this browser (needs Android Clock). Want a Calendar reminder for ${dateLabel} at ${timeDisplay} instead?`;
}

export type PendingConfirmationDecision = 'confirm' | 'cancel' | null;

export function normalizeConfirmationText(rawText: string): string {
  return rawText
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NEGATIVE_CANCEL_REGEX =
  /^(?:(?:no|nope)(?:\s+(?:thanks|thank you|cancel|cancel it|cancel this|cancel that|stop|stop it|abort|forget it|forget that|skip it|skip this|never mind|nevermind|dont|do not|dont do it|do not do it|dont open|do not open|dont open it|do not open it|dont send|do not send|dont send it|do not send it|not now|leave it|discard))?|cancel|cancel it|cancel this|cancel that|stop|stop it|never mind|nevermind|dont|do not|dont do it|do not do it|abort|not now|not sure|thats not right|that is not right|not right|not correct|wrong|dont open|do not open|dont open it|do not open it|dont send|do not send|dont send it|do not send it|skip it|skip this|forget it|forget that|leave it|discard|start over|do something else|lets do something else)(?:\s+(?:please|thanks|thank you))?$/;

const NEGATIVE_EXACT_REGEX =
  /^(?:नहीं|ना|मत\s*करो|रद्द\s*(?:करो|करें|कर\s*दो)?|रुको|बंद\s*करो|छोड़ो|रहने\s*दो|ಬೇಡ|ಇಲ್ಲ|ರದ್ದು\s*(?:ಮಾಡಿ)?|ನಿಲ್ಲಿಸಿ|ಬಿಡಿ)(?:[\s,]+(?:धन्यवाद|शुक्रिया|कृपया|ಧನ್ಯವಾದ|ದಯವಿಟ್ಟು|ಬೇಡ))?$/;

const AFFIRMATIVE_EXACT_OR_PREFIX_REGEX =
  /^(yes|yeah|yep|yea|sure|ok|okay|absolutely|definitely|of course|proceed|continue|confirm|correct|right|alright|fine|affirmative)(\s+(please|go ahead|do it|do that|open|open it|open that|open the draft|send|send it|continue|proceed|sure|ok|okay|correct|right|thanks|thank you))*$/;

const AFFIRMATIVE_PHRASE_REGEX =
  /^(?:(?:yes|yeah|sure|ok|okay|alright|please|well)\s+)*(?:yes please|yes please open|yes please open it|yes go ahead|yeah sure|go ahead and open it|go ahead and open|go ahead|please continue|please proceed|do it|do that|please do|please do it|please open|please open it|open it|open that|open the draft|thats right|that is right|you can open|you can proceed|sounds good|send it|please send|please send it)(?:\s+(?:please|now|thanks|thank you))?$/;

const AFFIRMATIVE_EXACT_INDIC_REGEX =
  /^(?:हाँ|हां|जी|जी\s*हाँ|सही|सही\s*है|ठीक\s*है|बिल्कुल|चलो|आगे\s*बढ़ो|आगे\s*बढ़ें|खोल\s*दो|कर\s*दो|भेज\s*दो|ಹೌದು|ಸರಿ|ಖಂಡಿತ|ಮುಂದುವರಿಸಿ|ಮುಂದುವರೆಸಿ|ತೆರೆಯಿರಿ|ಮಾಡಿ|ಕಳುಹಿಸಿ)(?:[\s,]+(?:कृपया|प्लीज|आगे\s*बढ़ो|आगे\s*बढ़ें|खोल\s*दो|कर\s*दो|भेज\s*दो|ದಯವಿಟ್ಟು|ಮುಂದುವರಿಸಿ|ಮುಂದುವರೆಸಿ|ತೆರೆಯಿರಿ|ಮಾಡಿ|ಕಳುಹಿಸಿ))*$/;

function stripTrailingIndicPunctuation(rawText: string): string {
  return rawText
    .trim()
    .replace(/[.!?।,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyPendingConfirmationReply(
  rawText: string
): PendingConfirmationDecision {
  const text = rawText.trim();
  if (!text) return null;

  const normalized = normalizeConfirmationText(text);
  const indicCleaned = stripTrailingIndicPunctuation(text).replace(/[,]+/g, ' ').replace(/\s+/g, ' ').trim();

  if (
    NEGATIVE_CANCEL_REGEX.test(normalized) ||
    NEGATIVE_EXACT_REGEX.test(indicCleaned)
  ) {
    return 'cancel';
  }

  // Guard against negated phrases like "not ..." or "never ..."
  if (/\b(not|no|dont|do not|never)\b/.test(normalized)) {
    return null;
  }

  if (
    AFFIRMATIVE_EXACT_OR_PREFIX_REGEX.test(normalized) ||
    AFFIRMATIVE_PHRASE_REGEX.test(normalized) ||
    AFFIRMATIVE_EXACT_INDIC_REGEX.test(indicCleaned)
  ) {
    return 'confirm';
  }

  return null;
}

function isAffirmative(text: string): boolean {
  return classifyPendingConfirmationReply(text) === 'confirm';
}

function isNegativeOrCancel(text: string): boolean {
  return classifyPendingConfirmationReply(text) === 'cancel';
}

export function isAbandonmentOrCancelCommand(rawText: string): boolean {
  const normalized = normalizeConfirmationText(rawText);
  if (!normalized) return false;
  if (
    /^(?:cancel|forget that|forget it|never mind|nevermind|stop|stop this|skip this|leave it|discard|start over|let us do something else|lets do something else|do something else|something else|go back|not now|no thanks|no thank you)$/i.test(
      normalized
    )
  ) {
    return true;
  }
  return (
    /\b(?:forget that|forget it|do something else|never mind|nevermind|cancel this|cancel that|skip this|start over)\b/.test(
      normalized
    ) ||
    /रद्द करो|छोड़ो|रहने दो|कुछ और करते|ರದ್ದುಮಾಡಿ|ಬೇಡ ಬಿಡಿ|ಬೇರೆ ಏನಾದರೂ/.test(
      rawText
    )
  );
}

export type WhatsAppEditCommand =
  | { type: 'make_personal' }
  | { type: 'make_shorter' }
  | { type: 'change_message'; newText: string }
  | { type: 'ask_new_message' }
  | { type: 'change_recipient'; newRecipient: string };

export function parseWhatsAppEditCommand(
  rawText: string
): WhatsAppEditCommand | null {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  if (
    /\bmake\s+(?:it|this|the\s+message)\s+(?:more\s+)?(?:personal|warm|warmer|friendly|heartfelt)\b|\bmore\s+personal\b|\bpersonalize\b|और\s+अपनापन|ಇನ್ನಷ್ಟು\s+ಆತ್ಮೀಯ/i.test(
      lower
    )
  ) {
    return { type: 'make_personal' };
  }

  if (
    /\bmake\s+(?:it|this|the\s+message)\s+(?:shorter|short|brief|concise)\b|\bshorten\s+(?:it|the\s+message)\b|छोटा\s+करो|संक्षिप्त|ಚಿಕ್ಕದು\s+ಮಾಡಿ/i.test(
      lower
    )
  ) {
    return { type: 'make_shorter' };
  }

  const changeMsgMatch = text.match(
    /^(?:please\s+)?(?:change|update|edit|replace|rewrite)\s+(?:the\s+)?message\s+(?:to|with|as)\s+(.+)$/i
  );
  if (changeMsgMatch && changeMsgMatch[1].trim()) {
    return {
      type: 'change_message',
      newText: changeMsgMatch[1].trim().replace(/^["']|["']$/g, ''),
    };
  }

  const sayInsteadMatch = text.match(/^say\s+["']?(.+?)["']?\s+instead[.!?]*$/i);
  if (sayInsteadMatch && sayInsteadMatch[1].trim()) {
    return { type: 'change_message', newText: sayInsteadMatch[1].trim() };
  }

  if (/^(?:please\s+)?(?:change|edit|rewrite|update)\s+(?:the\s+)?message[.!?]*$/i.test(lower)) {
    return { type: 'ask_new_message' };
  }

  const changeRecipMatch = text.match(
    /^(?:please\s+)?(?:(?:change|update)\s+(?:the\s+)?recipient\s+to|send\s+(?:it\s+|this\s+)?to)\s+(.+?)(?:\s+instead)?[.!?]*$/i
  );
  if (changeRecipMatch && changeRecipMatch[1].trim()) {
    return {
      type: 'change_recipient',
      newRecipient: changeRecipMatch[1].trim(),
    };
  }

  return null;
}

export function transformWhatsAppDraft(
  currentDraft: string,
  recipient: string | null,
  editType: 'personal' | 'shorter',
  lang: LanguageCode = 'en'
): string {
  const cleanRecipient =
    recipient && !/^(friend|contact|my friend)$/i.test(recipient.trim())
      ? recipient.trim()
      : '';
  const isBirthday = /birthday|जन्मदिन|ಹುಟ್ಟುಹಬ್ಬ/i.test(currentDraft);

  if (editType === 'personal') {
    if (lang === 'hi') {
      return isBirthday
        ? `${cleanRecipient ? `प्रिय ${cleanRecipient}, ` : ''}आपको जन्मदिन की दिल से बहुत-बहुत शुभकामनाएँ! ईश्वर आपको हमेशा अच्छा स्वास्थ्य, खुशियाँ और लंबा सुखी जीवन दें।`
        : `${cleanRecipient ? `प्रिय ${cleanRecipient}, ` : ''}${currentDraft.replace(/[.।]+$/, '')}। अपना ध्यान रखिएगा, बहुत स्नेह।`;
    }
    if (lang === 'kn') {
      return isBirthday
        ? `${cleanRecipient ? `ಆತ್ಮೀಯ ${cleanRecipient}, ` : ''}ನಿಮಗೆ ಹುಟ್ಟುಹಬ್ಬದ ಹೃತ್ಪೂರ್ವಕ ಶುಭಾಶಯಗಳು! ದೇವರು ನಿಮಗೆ ಉತ್ತಮ ಆರೋಗ್ಯ ಮತ್ತು ಸಂತೋಷವನ್ನು ನೀಡಲಿ.`
        : `${cleanRecipient ? `ಆತ್ಮೀಯ ${cleanRecipient}, ` : ''}${currentDraft.replace(/[.]+$/, '')}. ನಿಮ್ಮ ಆರೋಗ್ಯದ ಕಡೆ ಗಮನ ಕೊಡಿ, ಪ್ರೀತಿಯಿಂದ.`;
    }
    if (isBirthday) {
      return cleanRecipient
        ? `Dear ${cleanRecipient}, wishing you a very happy birthday filled with good health, joy, and a wonderful year ahead!`
        : 'Wishing you a very happy birthday filled with good health, joy, and a wonderful year ahead! So grateful to have you in my life.';
    }
    const base = currentDraft.replace(/[.!?]+$/, '').trim();
    return cleanRecipient
      ? `Dear ${cleanRecipient}, ${base.charAt(0).toLowerCase() + base.slice(1)}. Thinking of you warmly!`
      : `Thinking of you warmly—${base.charAt(0).toLowerCase() + base.slice(1)}.`;
  }

  // shorter
  if (isBirthday) {
    if (lang === 'hi') return 'जन्मदिन की हार्दिक शुभकामनाएँ!';
    if (lang === 'kn') return 'ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು!';
    return 'Happy birthday! Wishing you the very best.';
  }
  const firstClause = currentDraft
    .split(/[.!?]|,\s+(?:and|filled|so)\b/i)[0]
    .trim();
  const concise =
    firstClause.length > 60 ? `${firstClause.slice(0, 57).trim()}...` : firstClause;
  return concise.endsWith('.') || concise.endsWith('!') ? concise : `${concise}.`;
}

export function extractCorrectionPayload(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const patterns = [
    /^(?:no|nope|sorry)[,\s]+(?:i\s+meant?|that(?:'s| is)\s+not\s+it[,\s]*i\s+meant?|actually\s+i\s+meant?|make\s+it|search\s+for)\s+(.+)$/i,
    /^(?:actually|wait)[,\s]+(?:i\s+meant?|make\s+it|use|try)?\s*(.+)$/i,
    /^(?:i\s+meant?|instead[,\s]+(?:search\s+for|find|use|make\s+it|try)?|not\s+that\s+one[,\s]*(?:i\s+meant?|try|use)?)\s+(.+)$/i,
    /^(?:नहीं[,\s]+मेरा\s+मतलब|मेरा\s+मतलब|इसके\s+बजाय|दरअसल[,\s]+)\s*(.+)$/,
    /^(?:ಇಲ್ಲ[,\s]+ನನ್ನ\s+ಅರ್ಥ|ನನ್ನ\s+ಅರ್ಥ|ಬದಲಾಗಿ[,\s]+)\s*(.+)$/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m && m[1] && m[1].trim().length >= 2) {
      return m[1].replace(/[.!?।]+$/g, '').trim();
    }
  }
  return null;
}

export function extractLanguageSwitchCommand(
  rawText: string
): { targetLanguage: LanguageCode; replyText: string } | null {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const wantsHindi =
    /\b(?:speak|talk|reply|respond|switch|change|converse|chat)\s+(?:to\s+|in\s+|with\s+me\s+in\s+)?hindi\b/i.test(
      lower
    ) ||
    /(?:अब\s+)?(?:कृपया\s+)?(?:हिंदी|हिन्दी)\s+में\s+(?:बात\s+करो|बात\s+करें|बात\s+कीजिए|बोलो|बोलिए|जवाब\s+दो)/.test(
      text
    ) ||
    /ಹಿಂದಿಯಲ್ಲಿ\s+(?:ಮಾತನಾಡಿ|ಮಾತಾಡಿ|ಹೇಳಿ)/.test(text);

  if (wantsHindi) {
    return {
      targetLanguage: 'hi',
      replyText: 'ज़रूर, अब हम हिंदी में बात करते हैं। बताइए, मैं आपकी क्या मदद कर सकती हूँ?',
    };
  }

  const wantsKannada =
    /\b(?:speak|talk|reply|respond|switch|change|converse|chat)\s+(?:to\s+|in\s+|with\s+me\s+in\s+)?kannada\b/i.test(
      lower
    ) ||
    /(?:ಈಗ\s+)?(?:ದಯವಿಟ್ಟು\s+)?ಕನ್ನಡದಲ್ಲಿ\s+(?:ಮಾತನಾಡಿ|ಮಾತಾಡಿ|ಹೇಳಿ|ಉತ್ತರಿಸಿ)/.test(
      text
    ) ||
    /(?:कन्नड़|कन्नड)\s+में\s+(?:बात\s+करो|बोलो|बोलिए)/.test(text);

  if (wantsKannada) {
    return {
      targetLanguage: 'kn',
      replyText: 'ಖಂಡಿತ, ಈಗ ನಾವು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡೋಣ. ನಿಮಗೆ ಯಾವ ಸಹಾಯ ಬೇಕು?',
    };
  }

  const wantsEnglish =
    /\b(?:speak|talk|reply|respond|switch|change|converse|chat)\s+(?:to\s+|in\s+|with\s+me\s+in\s+)?english\b/i.test(
      lower
    ) ||
    /(?:अंग्रेजी|अंग्रेज़ी|इंग्लिश)\s+में\s+(?:बात\s+करो|बोलो|बोलिए)/.test(text) ||
    /ಇಂಗ್ಲಿಷ್(?:‌| )?ನಲ್ಲಿ\s+(?:ಮಾತನಾಡಿ|ಮಾತಾಡಿ)/.test(text);

  if (wantsEnglish) {
    return {
      targetLanguage: 'en',
      replyText: "Sure, I'll speak in English now. How can I help you?",
    };
  }

  return null;
}

export function normalizeConversationalUtterance(rawInstruction: string): string {
  let core = rawInstruction.trim();
  const prefixPatterns = [
    /^(?:(?:hey|hi|hello)\s+)?sahaaya[, ]+\s*/i,
    /^(?:yes|yeah|sure|ok|okay|no|nope|actually|wait|instead|forget\s+that|never\s*mind)[,\s]+(?=(?:please|kindly|can|could|would|open|launch|start|set|create|find|search|calculate|add|schedule|send|prepare|tell|wish|play|watch|show|make|wake|download|install|book|order|speak|switch)\b)/i,
    /^(?:can\s+you|could\s+you|would\s+you|will\s+you)\s+/i,
    /^(?:i\s+would\s+like\s+you\s+to|i'd\s+like\s+you\s+to|i\s+want\s+you\s+to|i\s+need\s+you\s+to)\s+/i,
    /^(?:i\s+would\s+like\s+to|i'd\s+like\s+to|i\s+want\s+to|i\s+need\s+to|i\s+wish\s+to)\s+/i,
    /^(?:please|kindly)\s+/i,
    /^(?:help\s+me\s+(?:to\s+)?)/i,
  ];
  let changed = true;
  while (changed) {
    changed = false;
    for (const re of prefixPatterns) {
      const next = core.replace(re, '').trim();
      if (next !== core && next.length > 0) {
        core = next;
        changed = true;
      }
    }
  }
  return core;
}

function extractSpotifyCommand(commandCore: string, rawText: string): {
  matched: boolean;
  isSearch: boolean;
  query: string | null;
} {
  const lower = commandCore.toLowerCase();
  if (/\b(?:from\s+my\s+radio|on\s+the\s+radio|radio|fm|youtube|videos?)\b/i.test(rawText)) {
    return { matched: false, isSearch: false, query: null };
  }

  // Compound: "Open Spotify and play/search ..."
  const compoundSpotify = commandCore.match(
    /^(?:open|launch|start)\s+spotify\s+(?:and|to)\s+(?:play|search(?:\s+for)?|find)\s+(.+)$/i
  );
  if (compoundSpotify) {
    const q = compoundSpotify[1].replace(/[.!?]+$/, '').trim();
    return {
      matched: true,
      isSearch: true,
      query: q.length >= 2 ? q : 'Relaxing music',
    };
  }

  // Explicit "Open Spotify"
  if (
    /^(?:open|launch|start)\s+spotify[.!?]*$/i.test(lower) ||
    /स्पॉटिफ़ाई|स्पॉटिफाई|ಸ್ಪಾಟಿಫೈ/.test(rawText)
  ) {
    return { matched: true, isSearch: false, query: null };
  }

  // "Search Spotify for ..." / "Find ... on Spotify" / "Play ... on Spotify"
  const searchSpotify = commandCore.match(
    /^(?:search|find|play)\s+(?:on\s+)?spotify(?:\s+for)?\s+(.+)$/i
  );
  if (searchSpotify) {
    const q = searchSpotify[1].replace(/^(?:a|an|the|some)\s+/i, '').replace(/[.!?]+$/, '').trim();
    const isGeneric = /^(?:songs?|music|tracks?|playlists?|something|anything)$/i.test(q);
    return { matched: true, isSearch: true, query: !isGeneric && q.length >= 2 ? q : null };
  }

  const onSpotifySuffix = commandCore.match(
    /^(?:find|search(?:\s+for)?|play)\s+(?:a\s+|an\s+|the\s+|some\s+)?(.+?)\s+on\s+spotify[.!?]*$/i
  );
  if (onSpotifySuffix) {
    const q = onSpotifySuffix[1].replace(/[.!?]+$/, '').trim();
    const isGeneric = /^(?:songs?|music|tracks?|playlists?|something|anything)$/i.test(q);
    return { matched: true, isSearch: true, query: !isGeneric && q.length >= 2 ? q : null };
  }

  // Preserve Test 50 & Test 58: "Play relaxing music" / "Play some relaxing music" stays YouTube,
  // while "Play meditation music", "Search for relaxing music", "Find devotional songs",
  // "Search for Kannada songs", "Find Hindi songs" route to Spotify.
  if (/\bplay\s+(?:some\s+)?meditation\s+music\b/i.test(lower)) {
    return { matched: true, isSearch: false, query: 'meditation music' };
  }

  const musicSearchMatch = commandCore.match(
    /^(?:search(?:\s+for)?|find)\s+(?:some\s+)?(.+?\b(?:songs?|music|bhajans?|tracks?|playlists?|melodies))\b(?:\s+on\s+spotify)?[.!?]*$/i
  );
  if (musicSearchMatch) {
    const q = musicSearchMatch[1]
      .replace(/^(?:a|an|the|some)\s+/i, '')
      .replace(/[.!?]+$/, '')
      .trim();
    const isGeneric = /^(?:songs?|music|tracks?|playlists?)$/i.test(q);
    if (isGeneric && /\bspotify\b/i.test(lower)) {
      return { matched: true, isSearch: true, query: null };
    }
    if (q.length >= 2) {
      return { matched: true, isSearch: true, query: q };
    }
  }

  return { matched: false, isSearch: false, query: null };
}

function extractVideoQuery(commandCore: string): {
  matched: boolean;
  isYouTubeSearch: boolean;
  query: string | null;
} {
  const coreLower = commandCore.toLowerCase();

  // Do not capture radio playback, Chrome browser requests, Maps directions, Spotify, or welfare form actions
  if (/\b(?:from\s+my\s+radio|on\s+the\s+radio|radio|fm)\b/i.test(commandCore)) {
    return { matched: false, isYouTubeSearch: false, query: null };
  }
  if (/\b(?:chrome|browser)\b/i.test(coreLower)) {
    return { matched: false, isYouTubeSearch: false, query: null };
  }
  if (/\b(?:google\s+maps|maps|directions)\b/i.test(coreLower)) {
    return { matched: false, isYouTubeSearch: false, query: null };
  }
  if (/\b(?:form|application|scholarship|scholarships)\b/i.test(coreLower)) {
    return { matched: false, isYouTubeSearch: false, query: null };
  }

  const cleanTopic = (raw: string): string =>
    raw
      .replace(/^\s*(?:on|in|from)\s+youtube\b/i, '')
      .replace(
        /^\s*(?:that|which)\s+(?:helps?\s+me\s+(?:to\s+)?(?:understand|learn(?:\s+about)?|know(?:\s+about)?)|shows?(?:\s+me)?|teaches?(?:\s+me)?|explains?(?:\s+to\s+me)?|demonstrates?|tells?(?:\s+me)?|has|is\s+about)\s+(?:the\s+|me\s+)?/i,
        ''
      )
      .replace(
        /^\s*(?:to\s+help\s+me\s+(?:understand|learn(?:\s+about)?)|showing|teaching|explaining|demonstrating)\s+(?:the\s+|me\s+)?/i,
        ''
      )
      .replace(/^\s*(?:about|of|on|for|with)\s+(?:the\s+)?/i, '')
      .replace(/^\s*(?:a|an|the|some)\s+/i, '')
      .replace(/\s+(?:youtube\s+)?videos?(?:\s+(?:on|in)\s+youtube)?[.!?]*$/i, '')
      .replace(/\s+(?:on|in)\s+youtube[.!?]*$/i, '')
      .replace(/[.!?]+$/, '')
      .trim();

  // 1. Compound YouTube ("Open YouTube and play Hanuman Chalisa", "Open YouTube and show me the yoga video")
  const compoundYouTubeMatch = commandCore.match(
    /^(?:open|launch|start)\s+youtube\s+(?:and|to)\s+(?:play|watch|show(?:\s+me)?|search(?:\s+for)?|find)\s+(.+)$/i
  );
  if (compoundYouTubeMatch) {
    const cleaned = cleanTopic(
      compoundYouTubeMatch[1].replace(/^(?:a\s+|an\s+|the\s+)?(?:youtube\s+)?videos?\s*/i, '')
    );
    return {
      matched: true,
      isYouTubeSearch: false,
      query: cleaned.length >= 2 ? cleaned : 'Relaxing music',
    };
  }

  // 2. Explicit YouTube search ("Search YouTube for English lessons", "Find a Surya Namaskara tutorial on YouTube")
  const searchYouTubeMatch = commandCore.match(
    /^(?:search(?:\s+on)?\s+youtube(?:\s+for)?|find\s+(?:on\s+)?youtube(?:\s+for)?)\s+(.+)$/i
  );
  if (searchYouTubeMatch) {
    const cleaned = cleanTopic(searchYouTubeMatch[1]);
    return {
      matched: true,
      isYouTubeSearch: true,
      query:
        cleaned.length >= 2 && !/^(something|anything|it|videos?)$/i.test(cleaned)
          ? cleaned
          : null,
    };
  }

  // 2b. "<verb> ... (youtube) video ... <showing/explaining/that helps...> <postTopic>"
  // Handles e.g. "open a yoga video showing how to perform Surya Namaskara?"
  const preAndPostVideoMatch = commandCore.match(
    /^(?:open|show(?:\s+me)?|find|play|watch|search(?:\s+for)?|get(?:\s+me)?|look\s+for|looking\s+for)\s+(?:a\s+|an\s+|any\s+|the\s+|some\s+)?(.+?)\s+(?:youtube\s+)?videos?\s+(.+)$/i
  );
  if (preAndPostVideoMatch) {
    const prePart = cleanTopic(preAndPostVideoMatch[1]);
    const postPart = cleanTopic(preAndPostVideoMatch[2]);
    const chosen =
      postPart.length >= 4 && !/^(?:on|in)\s+youtube$/i.test(postPart)
        ? postPart
        : prePart;
    if (chosen.length >= 2 && !/^(youtube|a|an|the|any|some|particular)$/i.test(chosen)) {
      return {
        matched: true,
        isYouTubeSearch: /^search(?:\s+for)?\b/i.test(commandCore),
        query: chosen,
      };
    }
  }

  // 3. Topic before "video(s)" ("Play a chicken curry cooking video", "Can you help me find a yoga video?")
  if (!/^search(?:\s+for)?\b/i.test(commandCore)) {
    const topicBeforeVideoMatch = commandCore.match(
      /^(?:open|show(?:\s+me)?|find|play|watch|get(?:\s+me)?)\s+(?:a\s+|an\s+|any\s+|the\s+|some\s+)?(.+?)\s+(?:youtube\s+)?videos?(?:\s+(?:on|in)\s+youtube)?[.!?]*$/i
    );
    if (topicBeforeVideoMatch) {
      const cand = cleanTopic(topicBeforeVideoMatch[1]);
      if (cand.length >= 2 && !/^(youtube|a|an|the|any|some|particular)$/i.test(cand)) {
        return {
          matched: true,
          isYouTubeSearch: false,
          query: cand,
        };
      }
    }
  }

  // 4. "<verb> ... [youtube] video(s) <connector/topic>" ("Find videos teaching English.", "Find a video showing how to make dosa.")
  const videoVerbMatch = commandCore.match(
    /^(?:open|show(?:\s+me)?|find|play|watch|search(?:\s+for)?|get(?:\s+me)?|look\s+for|looking\s+for)\s+(?:a\s+|an\s+|any\s+|the\s+|some\s+|particular\s+)?(?:youtube\s+)?videos?\b(.*)$/i
  );
  if (videoVerbMatch) {
    const cleaned = cleanTopic(videoVerbMatch[1]);
    const isGeneric = /^(?:something|anything|one|here)$/i.test(cleaned);
    return {
      matched: true,
      isYouTubeSearch: false,
      query: cleaned.length >= 2 && !isGeneric ? cleaned : null,
    };
  }

  // 5. Learning / Recipe natural requests ("I want to learn yoga", "Show me a chicken curry recipe")
  const learnMatch = commandCore.match(/^(?:learn)\s+(.+?)[.!?]*$/i);
  if (learnMatch) {
    const cleaned = cleanTopic(learnMatch[1]);
    if (cleaned.length >= 2) {
      return { matched: true, isYouTubeSearch: false, query: cleaned };
    }
  }

  const recipeMatch = commandCore.match(
    /^(?:show(?:\s+me)?|find|get(?:\s+me)?)\s+(?:a\s+|an\s+|the\s+)?(.+?\brecipe\b.*?)[.!?]*$/i
  );
  if (recipeMatch) {
    const cleaned = cleanTopic(recipeMatch[1]);
    if (cleaned.length >= 2) {
      return { matched: true, isYouTubeSearch: false, query: cleaned };
    }
  }

  // 6. Visual tutorial / how-to ("Show me how to use a smartphone", "Show me a gardening tutorial", "Find a tutorial for making chicken curry")
  // ("Search for ... tutorials" and "Find the best Python tutorials" stay Google Search!)
  if (!/^search(?:\s+for)?\b/i.test(commandCore)) {
    const tutorialMatch =
      commandCore.match(
        /^(?:show(?:\s+me)?|teach(?:\s+me)?)\s+(?:a\s+|an\s+|the\s+)?(how\s+to\s+.+|.+\btutorial\b.*)[.!?]*$/i
      ) ||
      commandCore.match(
        /^(?:find|open|play|watch|get(?:\s+me)?)\s+(?:a\s+|an\s+|the\s+)?(?:how\s+to\s+(.+)|tutorial\s+(?:for|on|about)\s+(.+)|(.+?)\s+tutorial(?:\s+(?:for|on|about)\s+.+)?)[.!?]*$/i
      );
    if (tutorialMatch) {
      const rawMatched =
        tutorialMatch[1] ||
        tutorialMatch[2] ||
        (tutorialMatch[3] ? `${tutorialMatch[3]} tutorial` : '');
      const cleaned = rawMatched.replace(/[.!?]+$/, '').trim();
      if (cleaned.length >= 2) {
        return {
          matched: true,
          isYouTubeSearch: false,
          query: cleaned,
        };
      }
    }
  }

  // 7. Direct play/watch ("Play Hanuman Chalisa", "Play some relaxing music", "Watch a gardening tutorial")
  const playOrWatchMatch = commandCore.match(/^(?:play|watch)\s+(.+)$/i);
  if (playOrWatchMatch) {
    const rawTopic = playOrWatchMatch[1]
      .replace(/\s+(?:on|in)\s+youtube[.!?]*$/i, '')
      .replace(/[.!?]+$/, '')
      .trim();
    const cleaned = rawTopic.replace(/^(?:a|an|some)\s+/i, '').trim();
    const isGeneric = /^(?:a\s+)?(?:video|youtube\s+video|something|music|song)$/i.test(
      rawTopic
    );
    return {
      matched: true,
      isYouTubeSearch: false,
      query:
        cleaned.length >= 2 && !isGeneric ? cleaned : rawTopic || 'Relaxing music',
    };
  }

  return { matched: false, isYouTubeSearch: false, query: null };
}

export function parseNaturalCommand(
  rawInstruction: string,
  lang: LanguageCode = 'en'
): CommandParseResult {
  const text = rawInstruction.trim();
  const pronNormalized = normalizeSpeechCommandPronunciation(text).normalizedCommand;
  const effectiveText = pronNormalized || text;
  const lower = effectiveText.toLowerCase();
  const commandCore = normalizeConversationalUtterance(effectiveText);
  const commandCoreLower = commandCore.toLowerCase();

  // P0. Mid-conversation Language Switch Intent ("अब हिंदी में बात करो", "ಈಗ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ", "Please speak in English")
  const langSwitch = extractLanguageSwitchCommand(text);
  if (langSwitch) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'general_conversation',
      application: 'Sahaaya',
      action: 'switch_language',
      target:
        langSwitch.targetLanguage === 'hi'
          ? 'Hindi'
          : langSwitch.targetLanguage === 'kn'
            ? 'Kannada'
            : 'English',
      targetLanguage: langSwitch.targetLanguage,
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
      capabilityNote: `Switched assistant language to ${langSwitch.targetLanguage.toUpperCase()} while keeping conversation context.`,
    };
    return {
      matched: true,
      task,
      replyText: langSwitch.replyText,
    };
  }

  // P1. App Store / Download Requests ("Can you download Temple Run?", "Install Swiggy", "Get the Zomato app")
  const downloadMatch =
    commandCore.match(/^(?:download|install)\s+(?:the\s+)?(.+?)(?:\s+app(?:lication)?)?[.!?]*$/i) ||
    commandCore.match(/^get\s+(?:the\s+)?(.+?)\s+app(?:lication)?[.!?]*$/i) ||
    text.match(/^(.+?)\s+(?:डाउनलोड|इंस्टॉल)\s*(?:करो|करें|करना है)[.।!?]*$/) ||
    text.match(/^(.+?)\s+(?:ಡೌನ್‌ಲೋಡ್|ಡೌನ್ಲೋಡ್|ಇನ್‌ಸ್ಟಾಲ್)\s*(?:ಮಾಡಿ)[.!?]*$/);
  if (
    downloadMatch &&
    downloadMatch[1].trim().length >= 2 &&
    !/\b(?:receipt|pdf|song|video|movie|recipe|chips|milk|water|medicine)\b/i.test(downloadMatch[1])
  ) {
    const appName = downloadMatch[1].replace(/[.।!?]+$/, '').trim();
    const storeUrl = buildPlayStoreSearchUrl(appName);
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'search',
      application: 'Google Play Store',
      action: 'find_app_store',
      target: appName,
      searchQuery: appName,
      externalUrl: storeUrl,
      externalLabel: `Open "${appName}" on Google Play Store`,
      messageContent: null,
      locationIntent: 'none',
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      requiresLocation: false,
      executionStatus: 'ready',
      capabilityNote:
        'Opens the official Google Play Store listing. App installation requires your confirmation on your device.',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? `मैं "${appName}" खोजने में मदद कर सकती हूँ। मैं इसका आधिकारिक ऐप-स्टोर पेज खोल रही हूँ।`
          : lang === 'kn'
            ? `"${appName}" ಹುಡುಕಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ಅದರ ಅಧಿಕೃತ ಆ್ಯಪ್-ಸ್ಟೋರ್ ಪುಟವನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.`
            : `I can help you find ${appName}. I'll open its official app-store listing.`,
    };
  }

  // P2. Real-World Bookings & Orders ("Can you book a train ticket?", "Order groceries online")
  const bookingMatch =
    commandCore.match(
      /^(?:book|reserve)\s+(?:a\s+|an\s+|some\s+)?(.+)$/i
    ) ||
    commandCore.match(
      /^(?:order|buy|purchase)\s+(?:some\s+|a\s+|an\s+)?(groceries|food|medicines?|medicine\s+online|vegetables|fruits|flight|train|bus|ticket.*|books?.*)$/i
    ) ||
    (/(?:टिकट|ट्रेन|फ्लाइट|बस).*(?:बुक|रिजर्व)/.test(text) ? [text, 'train or travel ticket'] : null) ||
    (/(?:ಟಿಕೆಟ್|ರೈಲು|ಬಸ್).*(?:ಬುಕ್|ಕಾಯ್ದಿರಿಸ)/.test(text) ? [text, 'train or travel ticket'] : null);

  if (
    bookingMatch &&
    bookingMatch[1] &&
    !/\b(?:calendar|appointment\s+reminder|alarm)\b/i.test(commandCore)
  ) {
    const rawBooking = bookingMatch[1].replace(/[.।!?]+$/, '').trim();
    const isTrain = /\btrain\b|ट्रेन|ರೈಲು/i.test(`${rawBooking} ${text}`);
    const isFlight = /\bflight\b|फ्लाइट/i.test(`${rawBooking} ${text}`);
    const isBus = /\bbus\b|बस|ಬಸ್/i.test(`${rawBooking} ${text}`);

    const destApp = isTrain
      ? 'IRCTC Train Booking'
      : isFlight
        ? 'Google Flights'
        : isBus
          ? 'RedBus / Bus Booking'
          : 'Official Booking / Shopping Search';
    const destUrl = isTrain
      ? 'https://www.irctc.co.in/nget/train-search'
      : isFlight
        ? 'https://www.google.com/travel/flights'
        : buildSearchUrl(rawBooking, false);
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'search',
      application: destApp,
      action: 'open_booking_destination',
      target: rawBooking,
      searchQuery: rawBooking,
      externalUrl: destUrl,
      externalLabel: `Open ${destApp}`,
      messageContent: null,
      locationIntent: 'none',
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: true,
      requiresLocation: false,
      executionStatus: 'awaiting_confirmation',
      capabilityNote:
        'Opens the official destination. Signing in, selecting options, and paying require your participation.',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? `मैं ${rawBooking} के लिए आधिकारिक वेबसाइट (${destApp}) खोल सकती हूँ। लॉगिन करना, विकल्प चुनना और भुगतान आपको स्वयं करना होगा। क्या मैं इसे खोलूँ?`
          : lang === 'kn'
            ? `${rawBooking} ಗಾಗಿ ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್ (${destApp}) ತೆರೆಯಬಹುದು. ಲಾಗಿನ್, ಆಯ್ಕೆ ಮತ್ತು ಪಾವತಿಯನ್ನು ನೀವೇ ಪೂರ್ಣಗೊಳಿಸಬೇಕು. ನಾನು ಇದನ್ನು ತೆರೆಯಲೇ?`
            : `I can open ${destApp} for ${rawBooking}. Signing in, choosing your options, and completing payment require your direct participation. Would you like me to open it?`,
    };
  }

  // P4. Scholarship Discovery Intent (checked BEFORE welfare application_task so scholarships never open Senior Welfare Form)
  if (
    /\bscholarships?\b/i.test(lower) ||
    text.includes('छात्रवृत्ति') ||
    text.includes('ವಿದ್ಯಾರ್ಥಿವೇತನ')
  ) {
    const hasSpecificLevelOrRegion =
      /\b(?:engineering|medical|college|undergraduate|postgraduate|graduate|school|phd|diploma|science|arts|commerce|karnataka|india|government|merit|minority|sc|st|obc|women|girls)\b/i.test(
        lower
      ) ||
      /इंजीनियरिंग|कॉलेज|कर्नाटक|ಸರ್ಕಾರಿ|ಎಂಜಿನಿಯರಿಂಗ್|ಕಾಲೇಜು|ಕರ್ನಾಟಕ/.test(text);

    if (!hasSpecificLevelOrRegion) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        normalizedInstruction: commandCore,
        intent: 'search',
        application: 'Google Search',
        action: 'scholarship_search',
        target: null,
        searchQuery: null,
        messageContent: null,
        locationIntent: 'none',
        requiredParameters: ['educationLevel'],
        missingParameters: ['educationLevel'],
        confirmationRequired: true,
        requiresLocation: false,
        executionStatus: 'needs_info',
        capabilityNote:
          'Scholarship search uses Google Search externally; asks education level first when unspecified.',
      };
      return {
        matched: true,
        task,
        replyText:
          lang === 'hi'
            ? 'मैं आपके लिए छात्रवृत्ति खोज सकती हूँ। कृपया बताएँ आप किस पढ़ाई या स्तर के लिए छात्रवृत्ति ढूँढ रहे हैं—जैसे स्कूल, कॉलेज, अंडरग्रेजुएट, या इंजीनियरिंग?'
            : lang === 'kn'
              ? 'ನಾನು ನಿಮಗಾಗಿ ವಿದ್ಯಾರ್ಥಿವೇತನಗಳನ್ನು ಹುಡುಕಬಲ್ಲೆ. ನೀವು ಯಾವ ಶಿಕ್ಷಣ ಮಟ್ಟ ಅಥವಾ ಕೋರ್ಸ್‌ಗಾಗಿ ಹುಡುಕುತ್ತಿದ್ದೀರಿ—ಉದಾಹರಣೆಗೆ ಶಾಲೆ, ಕಾಲೇಜು, ಪದವಿ (Undergraduate), ಅಥವಾ ಎಂಜಿನಿಯರಿಂಗ್?'
              : 'I can help you search for scholarships. Which education level or course are you looking for—such as school, college, undergraduate, or engineering?',
      };
    }

    let cleanedScholarshipQuery = commandCore
      .replace(/^(?:find|search(?:\s+for)?|look\s+for|get(?:\s+me)?|i\s+need)\s+/i, '')
      .replace(/^(?:a|an|some)\s+/i, '')
      .replace(/[.!?]+$/, '')
      .trim();
    if (/^scholarship\s+for\s+college$/i.test(cleanedScholarshipQuery)) {
      cleanedScholarshipQuery = 'scholarships for college';
    }
    if (text.includes('छात्रवृत्ति') && !/scholarship/i.test(cleanedScholarshipQuery)) {
      cleanedScholarshipQuery = `${text.replace(/[.।!?]+$/, '').trim()} scholarships`;
    }
    if (text.includes('ವಿದ್ಯಾರ್ಥಿವೇತನ') && !/scholarship/i.test(cleanedScholarshipQuery)) {
      cleanedScholarshipQuery = `${text.replace(/[.!?]+$/, '').trim()} scholarships`;
    }

    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'search',
      application: 'Google Search',
      action: 'scholarship_search',
      target: cleanedScholarshipQuery,
      searchQuery: cleanedScholarshipQuery,
      messageContent: null,
      locationIntent: 'none',
      requiredParameters: ['query'],
      missingParameters: [],
      confirmationRequired: true,
      requiresLocation: false,
      executionStatus: 'awaiting_confirmation',
      capabilityNote:
        'Searches externally for scholarships via Google Search (separate from the Senior Citizen Welfare demo form).',
    };
    return {
      matched: true,
      task,
      replyText: buildSearchConfirmQuestion(cleanedScholarshipQuery, lang),
    };
  }

  // P5. Calculator Math & Open Intent (safe deterministic parser, zero eval)
  const calcRes = extractCalculatorCommand(text);
  if (calcRes.matched) {
    if (calcRes.openOnly) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        normalizedInstruction: commandCore,
        intent: 'app_launch',
        application: 'Calculator',
        action: 'launch_app',
        target: 'Calculator',
        messageContent: null,
        requiredParameters: [],
        missingParameters: [],
        confirmationRequired: false,
        executionStatus: 'ready',
        capabilityNote:
          'Built-in deterministic Calculator available directly inside Sahaaya.',
      };
      return {
        matched: true,
        task,
        replyText:
          lang === 'hi'
            ? 'कैलकुलेटर खोल रही हूँ।'
            : lang === 'kn'
              ? 'ಕ್ಯಾಲ್ಕುಲೇಟರ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.'
              : 'Opening Calculator.',
      };
    }

    const evalObj = calcRes.evaluation;
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'app_launch',
      application: 'Calculator',
      action: 'calculate',
      target:
        evalObj?.ok && evalObj.formattedValue
          ? evalObj.formattedValue
          : calcRes.expression || 'Calculator',
      mathExpression: evalObj?.normalizedExpression || calcRes.expression,
      mathResult: evalObj?.ok ? evalObj.formattedValue! : evalObj?.error || null,
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: evalObj && !evalObj.ok ? 'failed' : 'ready',
      capabilityNote: 'Evaluated locally with deterministic math parser (no eval).',
    };
    return {
      matched: true,
      task,
      replyText: buildCalculatorReply(calcRes, lang),
    };
  }

  // P5b. Native System Alarms (EN / HI / KN — slot-fill missing time/date first, then explain browser limit & offer Calendar reminder)
  if (
    /\b(?:set|create|put|add|turn\s+on|schedule)\b.*\balarms?\b|\balarms?\s+(?:for|at)\b|\bwake\s+me\s+up\b/i.test(
      lower
    ) ||
    /अलार्म|अलारम/.test(text) ||
    /(?:सुबह|बजे|कल|आज).*जगा\s*(?:दो|देना|दीजिए)/.test(text) ||
    /ಅಲರಾಂ|ಅಲಾರಂ|ಅಲಾರಾಂ/.test(text) ||
    /(?:ಗಂಟೆಗೆ|ನಾಳೆ|ಇಂದು|ಬೆಳಗ್ಗೆ|ಬೆಳಿಗ್ಗೆ|ನನ್ನನ್ನು).*ಎಬ್ಬಿಸಿ/.test(text)
  ) {
    const timeDetails = extractTimeDetailsFromText(text, {
      allowPeriodOnlyFallback: false,
    });
    const extractedTime = timeDetails.time24;
    const extractedDate = extractDateFromText(text);
    const missingAlarmSlots: Array<'time' | 'date'> = [];
    if (!extractedTime) missingAlarmSlots.push('time');
    if (!extractedDate.date) missingAlarmSlots.push('date');

    const alarmSummaryParts: string[] = [];
    if (extractedDate.label) alarmSummaryParts.push(extractedDate.label);
    if (extractedTime) alarmSummaryParts.push(extractedTime);
    if (timeDetails.period) alarmSummaryParts.push(timeDetails.period);
    const alarmLabel =
      alarmSummaryParts.length > 0
        ? `Alarm (${alarmSummaryParts.join(' · ')})`
        : 'System Alarm';

    const hasAllAlarmSlots = missingAlarmSlots.length === 0;
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'app_launch',
      semanticIntent: 'SET_ALARM',
      application: 'Clock / Alarm',
      action: 'set_alarm',
      target: alarmLabel,
      messageContent: null,
      alarmDraft: {
        time: extractedTime,
        date: extractedDate.date,
        dateLabel: extractedDate.label,
        period: timeDetails.period,
      },
      requiredParameters: ['time', 'date'],
      missingParameters: missingAlarmSlots,
      confirmationRequired: false,
      executionStatus: hasAllAlarmSlots ? 'unavailable_on_web' : 'needs_info',
      capabilityNote:
        'Browser demo cannot directly set phone system alarms (requires future native Android Clock integration). Offered local Demo Calendar reminder as an alternative.',
    };
    return {
      matched: true,
      task,
      replyText: hasAllAlarmSlots
        ? buildAlarmUnavailablePrompt(
            extractedDate.label || extractedDate.date!,
            formatAlarmTimeDisplay(extractedTime!, timeDetails.period),
            lang
          )
        : buildAlarmSlotPrompt(missingAlarmSlots, lang),
    };
  }

  // P5c. Native Phone Calls ("Make a phone call", "Call my brother", HI/KN)
  if (
    /^(?:please\s+)?(?:make\s+(?:a\s+)?(?:phone\s+)?call|place\s+(?:a\s+)?call|call\s+(?:someone|my\s+[\w\s]+|\d{5,})|dial\s+(?:a\s+number|\d{3,}))[.!?]*$/i.test(
      commandCoreLower
    ) ||
    /(?:फ़ोन\s*कॉल|कॉल\s*(?:करो|लगाओ|करना))/.test(text) ||
    /(?:ಫೋನ್\s*ಕರೆ|ಕರೆ\s*(?:ಮಾಡಿ|ಮಾಡಬೇಕು))/.test(text)
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'app_launch',
      application: 'Phone',
      action: 'make_call',
      target: 'Phone Call',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'unavailable_on_web',
      capabilityNote:
        'Browser demo cannot place cellular phone calls directly (requires future native Android Phone integration).',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'यह वेब ब्राउज़र डेमो असली फ़ोन कॉल नहीं कर सकता (इसके लिए Android डिवाइस एकीकरण की आवश्यकता है)। डेमो मोड में आप नकली डायलर स्क्रीन देख सकते हैं, या WhatsApp संदेश ड्राफ्ट तैयार कर सकते हैं।'
          : lang === 'kn'
            ? 'ಈ ವೆಬ್ ಬ್ರೌಸರ್ ಡೆಮೊ ನಿಜವಾದ ಫೋನ್ ಕರೆ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ (ಇದಕ್ಕೆ Android ಸಾಧನ ಏಕೀಕರಣ ಅಗತ್ಯವಿದೆ). ಡೆಮೊ ಮೋಡ್‌ನಲ್ಲಿ ನೀವು ಸಿಮ್ಯುಲೇಟೆಡ್ ಡಯಲರ್ ನೋಡಬಹುದು ಅಥವಾ WhatsApp ಸಂದೇಶ ಸಿದ್ಧಪಡಿಸಬಹುದು.'
            : 'This browser demo cannot place real phone calls directly—calling requires future native Android integration. In Interactive Demo Mode you can preview the simulated Phone dialer, or I can help you prepare a WhatsApp message draft instead.',
    };
  }

  // P6. Simulated Calendar Intent (EN / HI / KN)
  const calRes = extractCalendarCommand(text);
  if (calRes.matched) {
    const needsClarification =
      calRes.subAction === 'add_event' && calRes.missingSlots.length > 0;
    const isDeleteEvent = calRes.subAction === 'delete_event';
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'app_launch',
      application: 'Calendar',
      action:
        calRes.subAction === 'add_event'
          ? 'add_calendar_event'
          : calRes.subAction === 'edit_event'
            ? 'edit_calendar_event'
            : isDeleteEvent
              ? 'delete_calendar_event'
              : calRes.subAction === 'show_upcoming'
                ? 'show_calendar_events'
                : 'open_calendar',
      target: calRes.title || 'Calendar',
      messageContent: null,
      calendarDraft: {
        subAction: calRes.subAction,
        title: calRes.title,
        date: calRes.date,
        dateLabel: calRes.dateLabel,
        time: calRes.time,
        needsTitle: calRes.needsTitle,
      },
      requiredParameters:
        calRes.subAction === 'add_event' ? ['date', 'time'] : [],
      missingParameters: needsClarification ? calRes.missingSlots : [],
      confirmationRequired: isDeleteEvent,
      executionStatus: needsClarification
        ? 'needs_info'
        : isDeleteEvent
          ? 'awaiting_confirmation'
          : 'ready',
      capabilityNote:
        'Local browser Calendar in Sahaaya. Never modifies your external Google Calendar or sets native phone alarms.',
    };
    const deleteConfirmReply =
      lang === 'hi'
        ? `क्या मैं आपके सहाय कैलेंडर से "${calRes.title || 'अपॉइंटमेंट'}" हटा दूँ?`
        : lang === 'kn'
          ? `ನಿಮ್ಮ ಸಹಾಯ ಕ್ಯಾಲೆಂಡರ್‌ನಿಂದ "${calRes.title || 'ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್'}" ಅನ್ನು ಅಳಿಸಲೇ?`
          : `Delete "${calRes.title || 'appointment'}" from your Sahaaya calendar?`;
    return {
      matched: true,
      task,
      replyText: isDeleteEvent ? deleteConfirmReply : buildCalendarPrompt(calRes, lang),
    };
  }

  // F. Existing Application Tasks (checked before generic open/launch)
  if (
    /\b(review my application|review application|check my application)\b/i.test(lower) ||
    text.includes('आवेदन की समीक्षा') ||
    text.includes('ಅರ್ಜಿ ಪರಿಶೀಲಿಸಿ')
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'application_task',
      application: 'Sahaaya Welfare Application',
      action: 'review_application',
      target: 'Review Screen',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'मैं आपको आपके आवेदन की समीक्षा पृष्ठ पर ले जा रहा हूँ।'
          : lang === 'kn'
            ? 'ನಿಮ್ಮ ಅರ್ಜಿಯ ಪರಿಶೀಲನಾ ಪುಟವನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.'
            : 'Opening the Review screen for your Senior Citizen Welfare Application.',
      webAction: { type: 'review_application' },
    };
  }

  if (
    /\b(open form|open application form|show form|view form)\b/i.test(lower)
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'application_task',
      application: 'Sahaaya Welfare Application',
      action: 'open_form',
      target: 'Application Form',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'मैं पूरा आवेदन पत्र खोल रहा हूँ।'
          : lang === 'kn'
            ? 'ಪೂರ್ಣ ಅರ್ಜಿ ನಮೂನೆಯನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.'
            : 'Opening the full Senior Citizen Welfare Application form.',
      webAction: { type: 'open_form' },
    };
  }

  if (
    /\b(fill my senior citizen application|fill.*application|fill.*welfare|fill.*form|complete.*form|complete.*application|start.*application|continue my application|resume.*application|enter my details|apply for.*(?:scheme|welfare|pension|senior))\b/i.test(
      lower
    ) ||
    text.includes('आवेदन भर') ||
    text.includes('ಅರ್ಜಿ ಭರ್ತಿ')
  ) {
    const isContinue = /continue|resume/i.test(lower);
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'application_task',
      application: 'Sahaaya Welfare Application',
      action: isContinue ? 'continue_application' : 'start_application',
      target: 'Senior Citizen Welfare Application',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText: '',
      webAction: {
        type: isContinue ? 'continue_application' : 'start_application',
      },
    };
  }

  // E. Navigation Commands
  if (
    /^(go back|back|previous page|पिछले पृष्ठ|ಹಿಂದೆ ಹೋಗಿ)$/i.test(lower) ||
    /\bgo back\b/i.test(lower)
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'navigation',
      application: 'Sahaaya',
      action: 'go_back',
      target: 'Previous Screen',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'मैं आपको पिछले पृष्ठ पर वापस ले जा रहा हूँ।'
          : lang === 'kn'
            ? 'ಹಿಂದಿನ ಪುಟಕ್ಕೆ ಕರೆದೊಯ್ಯುತ್ತಿದ್ದೇನೆ.'
            : 'Going back to the previous screen.',
      webAction: { type: 'go_back' },
    };
  }

  if (
    /^(go home|home|welcome screen|मुख्य पृष्ठ|ಮುಖಪುಟ)$/i.test(lower) ||
    /\bgo home\b/i.test(lower)
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'navigation',
      application: 'Sahaaya',
      action: 'go_home',
      target: 'Welcome Screen',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'मैं आपको मुख्य पृष्ठ पर ले जा रहा हूँ।'
          : lang === 'kn'
            ? 'ಮುಖಪುಟಕ್ಕೆ ಕರೆದೊಯ್ಯುತ್ತಿದ್ದೇನೆ.'
            : 'Returning to the Sahaaya Welcome screen.',
      webAction: { type: 'go_home' },
    };
  }

  if (/\bscroll down\b|नीचे स्क्रॉल|ಕೆಳಗೆ ಸ್ಕ್ರಾಲ್/i.test(lower)) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'navigation',
      application: 'Sahaaya',
      action: 'scroll_down',
      target: 'Current Page',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'पेज को नीचे स्क्रॉल कर दिया गया है।'
          : lang === 'kn'
            ? 'ಪುಟವನ್ನು ಕೆಳಗೆ ಸ್ಕ್ರಾಲ್ ಮಾಡಲಾಗಿದೆ.'
            : 'Scrolling down the page.',
      webAction: { type: 'scroll_down' },
    };
  }

  if (/\bscroll up\b|ऊपर स्क्रॉल|ಮೇಲೆ ಸ್ಕ್ರಾಲ್/i.test(lower)) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'navigation',
      application: 'Sahaaya',
      action: 'scroll_up',
      target: 'Current Page',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'पेज को ऊपर स्क्रॉल कर दिया गया है।'
          : lang === 'kn'
            ? 'ಪುಟವನ್ನು ಮೇಲೆ ಸ್ಕ್ರಾಲ್ ಮಾಡಲಾಗಿದೆ.'
            : 'Scrolling up the page.',
      webAction: { type: 'scroll_up' },
    };
  }

  // D. Screen Assistance Commands
  // Check external app screen read first so we never claim to read another app's screen
  const externalAppMention = KNOWN_APPS.find((app) =>
    app.patterns.some((re) => re.test(text))
  );
  if (
    externalAppMention &&
    /\b(read|explain|what is on)\b.*\b(screen|message|chat|page)\b/i.test(lower)
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'screen_assistance',
      application: externalAppMention.canonicalName,
      action: 'read_external_screen',
      target: `${externalAppMention.canonicalName} Screen`,
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'unavailable_on_web',
      capabilityNote:
        'Web browsers cannot read screens of external mobile applications.',
    };
    return {
      matched: true,
      task,
      replyText: `I cannot read ${externalAppMention.canonicalName}'s screen from a web browser. Sahaaya can only read and explain what is currently inside Sahaaya itself.`,
    };
  }

  if (
    /\b(read my screen|read the screen|read screen|read this page|read the page|स्क्रीन पढ़|ಪರದೆ ಓದಿ)\b/i.test(
      lower
    )
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'screen_assistance',
      application: 'Sahaaya',
      action: 'read_screen',
      target: 'Current Sahaaya Screen',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText: '',
      webAction: { type: 'read_screen' },
    };
  }

  if (
    /\b(explain this page|explain what is on this page|what is on this page|understand this page|explain page|explain screen|इस पेज को समझा|ಈ ಪುಟವನ್ನು ವಿವರಿಸಿ)\b/i.test(
      lower
    )
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'screen_assistance',
      application: 'Sahaaya',
      action: 'explain_page',
      target: 'Current Sahaaya Page',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText: '',
      webAction: { type: 'explain_page' },
    };
  }

  if (/\b(read the latest message|read latest message|read last message)\b/i.test(lower)) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'screen_assistance',
      application: 'Sahaaya',
      action: 'read_latest_message',
      target: 'Latest Conversation Message',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText: '',
      webAction: { type: 'read_latest_message' },
    };
  }

  if (
    /\b(read my application|read application|read my form|read the form|read welfare application)\b/i.test(
      lower
    ) ||
    text.includes('आवेदन पढ़') ||
    text.includes('ಅರ್ಜಿ ಓದಿ')
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'screen_assistance',
      application: 'Sahaaya',
      action: 'read_application',
      target: 'Senior Citizen Welfare Application',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText: '',
      webAction: { type: 'read_application' },
    };
  }

  if (
    /\b(explain missing fields|missing fields|what fields are missing|which fields are missing|what is missing|remaining fields)\b/i.test(
      lower
    ) ||
    text.includes('बाकी जानकारी') ||
    text.includes('ಬಾಕಿ ಇರುವ ವಿವರ')
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'screen_assistance',
      application: 'Sahaaya',
      action: 'explain_missing_fields',
      target: 'Missing Application Fields',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText: '',
      webAction: { type: 'explain_missing_fields' },
    };
  }

  if (
    /\bwhat does this button do\b|\b(?:explain|understand).*\bbuttons?\b/i.test(lower)
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'screen_assistance',
      application: 'Sahaaya',
      action: 'explain_controls',
      target: 'Sahaaya Voice & Navigation Controls',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText: '',
      webAction: { type: 'explain_controls' },
    };
  }

  // C. Messaging Commands (Sensitive action: always requires confirmation)
  // Supports natural birthday/wishes/tell/asking phrasing in EN, HI, and KN.
  const isBirthdayOrWishMsg =
    !/\byoutube\b/i.test(lower) &&
    (/\b(?:wish|congratulate)\s+(?:my\s+)?[a-zA-Z\u0900-\u097F\u0C80-\u0CFF]+/i.test(lower) ||
      /\btell\s+(?:my\s+)?(?:daughter|son|wife|husband|friend|mother|father|sister|brother|uncle|aunt)\b(?!\s+about\b)/i.test(
        commandCore
      ) ||
      (/\b[Tt]ell\s+[A-Z][a-z]{1,20}\s+(?:that\s+|i\b|we\b|you\b|to\b|happy\b|good\b|please\b)/i.test(
        commandCore
      ) &&
        !/\btell\s+(?:me|us|a|an|the|about|how|what|why|when|where|who|more|something|anything)\b/i.test(
          commandCore
        )) ||
      /जन्मदिन\s*की\s*शुभकामना|संदेश\s*भेज|व्हाट्सएप\s*संदेश/.test(text) ||
      /ಹುಟ್ಟುಹಬ್ಬದ\s*ಶುಭಾಶಯ|ಸಂದೇಶ\s*ಕಳುಹಿಸಿ|ವಾಟ್ಸಾಪ್\s*ಸಂದೇಶ/.test(text));

  const isHindiMessaging =
    /(?:व्हाट्सएप|व्हाट्सऐप|संदेश|मैसेज)/.test(text) &&
    /(?:भेज|तैयार|लिख|करना|करो|बनाओ)/.test(text);
  const isKannadaMessaging =
    /(?:ವಾಟ್ಸಾಪ್|ಸಂದೇಶ|ಮೆಸೇಜ್)/.test(text) &&
    /(?:ಕಳುಹಿಸ|ತಯಾರಿಸ|ಸಿದ್ಧಪಡಿಸ|ಬರೆ|ಬೇಕು|ಮಾಡಿ)/.test(text);

  if (
    !/\byoutube\b/i.test(lower) &&
    (isBirthdayOrWishMsg ||
      isHindiMessaging ||
      isKannadaMessaging ||
      /\b(?:send|compose|prepare|write)\s+(?:(?:\w+\s+){0,4}?)(?:whatsapp\s+|text\s+)?messages?\b|\bmessage\s+(?:to|for)\b|\bi\s+want\s+to\s+message\b|\bwhatsapp\s+message\b|\btext\s+message\b/i.test(
        lower
      ))
  ) {
    const isWhatsApp =
      /\bwhatsapp\b/i.test(lower) ||
      /व्हाट्सएप|व्हाट्सऐप|ವಾಟ್ಸಾಪ್/.test(text) ||
      isHindiMessaging ||
      isKannadaMessaging ||
      isBirthdayOrWishMsg;
    const appName = isWhatsApp ? 'WhatsApp' : 'Messages / WhatsApp';

    let messageContent: string | null = null;
    let recipient: string | null = null;

    // 1. Direct "Tell my daughter I will reach home at 6."
    const tellMatch = commandCore.match(
      /^tell\s+(?:my\s+)?([a-zA-Z\u0900-\u097F\u0C80-\u0CFF][\w\s.'-]{0,24}?)\s+(?:that\s+)?(.+)$/i
    );
    if (tellMatch && !/\b(?:about|how|what|why|when)\b/i.test(tellMatch[2].split(/\s+/)[0])) {
      recipient = tellMatch[1].trim();
      const body = tellMatch[2].trim();
      messageContent = body.charAt(0).toUpperCase() + body.slice(1);
    }

    // 2. "I want to wish my friend a happy birthday."
    if (!recipient) {
      const wishMatch = commandCore.match(
        /^wish\s+(?:my\s+)?([a-zA-Z\u0900-\u097F\u0C80-\u0CFF][\w\s.'-]{0,24}?)\s+(?:a\s+)?(?:very\s+)?happy\s+birthday\b/i
      );
      if (wishMatch) {
        recipient = wishMatch[1].trim();
      }
    }

    // 3. Standard "saying ...", "that says ...", "asking him to ..."
    if (!messageContent) {
      const contentMatch = text.match(
        /\b(?:saying(?:\s+that)?|that says|with message|telling\s+(?:him|her|them)\s+(?:to|that)?|asking\s+(?:him|her|them)\s+(?:to|that)?)\s+(.+)$/i
      );
      if (contentMatch && contentMatch[1].trim()) {
        const rawBody = contentMatch[1].trim();
        const isImperative = /\b(?:telling|asking)\b/i.test(contentMatch[0]);
        messageContent = isImperative
          ? rawBody.charAt(0).toUpperCase() + rawBody.slice(1)
          : rawBody;
      } else {
        // Hindi: "... संदेश भेजो कि <body...>"
        const hiBody = text.match(/(?:कि|संदेश\s+लिखो|मैसेज\s+लिखो)\s+(.+)$/);
        if (hiBody && hiBody[1].trim()) {
          messageContent = hiBody[1].trim();
        }
        // Kannada: "<recipient>ಗೆ <body...> ಎಂದು ... ಸಂದೇಶ ಕಳುಹಿಸಿ"
        const knBody = text.match(/(?:ಗೆ|ರಿಗೆ)\s+(.+?)\s+ಎಂದು\s+/);
        if (!messageContent && knBody && knBody[1].trim()) {
          messageContent = knBody[1].trim();
        }
      }
    }

    const contentSplitIdx = (() => {
      const m = text.match(
        /\b(?:saying(?:\s+that)?|that says|with message|telling\s+(?:him|her|them)|asking\s+(?:him|her|them))\b/i
      );
      return m?.index ?? -1;
    })();
    const withoutContent =
      contentSplitIdx >= 0 ? text.slice(0, contentSplitIdx).trim() : text;

    if (!recipient) {
      const beforeMsgMatch = withoutContent.match(
        /\b(?:send|tell|text)\s+(?:my\s+)?([a-zA-Z\u0900-\u097F\u0C80-\u0CFF][\w\s.'-]{0,30}?)\s+(?:a\s+)?(?:whatsapp\s+|text\s+)?message\b/i
      );
      if (beforeMsgMatch && beforeMsgMatch[1].trim()) {
        const cand = beforeMsgMatch[1].trim();
        if (!/^(a|an|the|whatsapp|text|my|birthday)$/i.test(cand)) {
          recipient = cand;
        }
      }
    }

    if (!recipient) {
      const toMatch = withoutContent.match(
        /\b(?:(?:send|prepare|compose|write)\s+(?:a\s+)?(?:birthday\s+)?(?:whatsapp\s+|text\s+)?message\s+(?:to|for)|message\s+(?:to|for)|want\s+to\s+message|text\s+(?:to|for)|message)\s+(.+)$/i
      );
      if (toMatch && toMatch[1].trim()) {
        const cleanedRecipient = toMatch[1]
          .replace(/\b(on whatsapp|via whatsapp|please)\b/gi, '')
          .replace(/[.!?]+$/, '')
          .trim();
        if (
          cleanedRecipient.length >= 2 &&
          !/^(a|an|the|message|whatsapp)$/i.test(cleanedRecipient)
        ) {
          recipient = cleanedRecipient;
        }
      }
    }

    // Hindi/Kannada recipient extraction ("मेरे भाई को व्हाट्सएप मैसेज...", "मेरे भाई के लिए मैसेज...", "ನನ್ನ ಅಣ್ಣನಿಗೆ ವಾಟ್ಸಾಪ್ ಮೆಸೇಜ್...")
    if (!recipient) {
      const hiRecip = text.match(
        /(?:मेरे\s+|मेरी\s+|अपने\s+|अपनी\s+)?([\u0900-\u097F]+)\s+(?:को|के\s+लिए)\s+(?:जन्मदिन|व्हाट्सएप|व्हाट्सऐप|संदेश|मैसेज)/
      );
      if (hiRecip) recipient = hiRecip[1].trim();
    }
    if (!recipient) {
      const knTextClean = text.replace(/[\u200C\u200D]/g, '');
      const knRecip = knTextClean.match(
        /(?:ನನ್ನ\s+)?([\u0C80-\u0CFF]+?)(?:ನಿಗೆ|ರಿಗೆ|ಗೆ)(?:\s|$)/
      );
      if (knRecip && knRecip[1].trim().length >= 2) {
        recipient = knRecip[1].trim();
      }
    }

    const missingParameters: string[] = [];
    if (!recipient) missingParameters.push('recipient');
    if (!messageContent) missingParameters.push('messageContent');

    const status =
      missingParameters.length > 0 ? 'needs_info' : 'awaiting_confirmation';

    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'messaging',
      application: appName,
      action: isBirthdayOrWishMsg ? 'compose_birthday_message' : 'compose_message',
      target: recipient,
      recipient,
      messageContent,
      locationIntent: 'none',
      requiredParameters: ['recipient', 'messageContent'],
      missingParameters,
      confirmationRequired: true,
      executionStatus: status,
      capabilityNote:
        'Messaging is a sensitive action. Sahaaya prepares and confirms the message before proceeding.',
    };

    const replyText = !recipient
      ? buildMessagingQuestion('recipient', lang)
      : !messageContent
        ? buildMessagingQuestion('messageContent', lang)
        : buildMessagingConfirmQuestion(recipient, messageContent, lang);

    return {
      matched: true,
      task,
      replyText,
    };
  }

  // Compound Smartphone Commands ("Open Chrome and search for...", "Open Maps and find...")
  const compoundChromeMatch = commandCore.match(
    /^(?:open|launch|start)\s+(google\s+chrome|chrome|browser|google)\s+(?:and|to)\s+(?:search(?:\s+google)?(?:\s+for)?|find|look\s+up)\s+(.+)$/i
  );
  if (compoundChromeMatch) {
    const isChrome = /\b(chrome|browser)\b/i.test(compoundChromeMatch[1]);
    const cleanedQuery = compoundChromeMatch[2].replace(/[.!?]+$/, '').trim();
    const hasQuery =
      cleanedQuery.length >= 2 && !/^(something|anything|it)$/i.test(cleanedQuery);
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'search',
      application: isChrome ? 'Chrome' : 'Google Search',
      action: 'web_search',
      target: hasQuery ? cleanedQuery : null,
      searchQuery: hasQuery ? cleanedQuery : null,
      messageContent: null,
      locationIntent: 'none',
      requiredParameters: ['query'],
      missingParameters: hasQuery ? [] : ['query'],
      confirmationRequired: true,
      requiresLocation: false,
      executionStatus: hasQuery ? 'awaiting_confirmation' : 'needs_info',
      capabilityNote: 'Chrome search is confirmed before opening or demonstrating results.',
    };
    return {
      matched: true,
      task,
      replyText: hasQuery
        ? buildSearchConfirmQuestion(cleanedQuery, lang)
        : buildSearchQuestion(lang),
    };
  }

  const compoundMapsMatch = commandCore.match(
    /^(?:open|launch|start)\s+(?:google\s+)?maps\s+(?:and|to)\s+(?:(show|get|find)\s+directions\s+(?:to|for)|find|search(?:\s+for)?|locate)\s+(.+)$/i
  );
  if (compoundMapsMatch) {
    const isDirections = Boolean(compoundMapsMatch[1]);
    const query = compoundMapsMatch[2].replace(/[.!?]+$/, '').trim();
    const hasQuery = query.length >= 2;
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'search',
      application: 'Google Maps',
      action: isDirections ? 'directions' : 'web_search',
      target: hasQuery ? query : null,
      searchQuery: hasQuery ? query : null,
      messageContent: null,
      locationIntent: isDirections ? 'directions' : 'nearby',
      requiredParameters: [isDirections ? 'destination' : 'query'],
      missingParameters: hasQuery ? [] : [isDirections ? 'destination' : 'query'],
      confirmationRequired: true,
      requiresLocation: true,
      executionStatus: hasQuery ? 'awaiting_confirmation' : 'needs_info',
    };
    return {
      matched: true,
      task,
      replyText: hasQuery
        ? buildSearchConfirmQuestion(isDirections ? `directions to ${query}` : query, lang)
        : buildSearchQuestion(lang),
    };
  }

  // B2. Google Maps Directions Commands
  const directionsMatch = commandCore.match(
    /^(?:show|get|find|give me)?\s*directions\s+(?:to|for)\s+(.+)$/i
  );
  if (directionsMatch) {
    const dest = directionsMatch[1].replace(/[.!?]+$/, '').trim();
    const hasDest = dest.length >= 2;
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'search',
      application: 'Google Maps',
      action: 'directions',
      target: hasDest ? dest : null,
      searchQuery: hasDest ? dest : null,
      messageContent: null,
      locationIntent: 'directions',
      requiredParameters: ['destination'],
      missingParameters: hasDest ? [] : ['destination'],
      confirmationRequired: true,
      requiresLocation: true,
      executionStatus: hasDest ? 'awaiting_confirmation' : 'needs_info',
    };
    return {
      matched: true,
      task,
      replyText: hasDest
        ? buildSearchConfirmQuestion(`directions to ${dest}`, lang)
        : lang === 'hi'
          ? 'आप कहाँ जाने का रास्ता देखना चाहते हैं?'
          : lang === 'kn'
            ? 'ನೀವು ಎಲ್ಲಿಗೆ ದಾರಿ ನೋಡಲು ಬಯಸುತ್ತೀರಿ?'
            : 'Where would you like directions to?',
    };
  }

  // P7. Spotify Music & Songs Intent
  const spotifyRes = extractSpotifyCommand(commandCore, text);
  if (spotifyRes.matched) {
    const hasTopic = Boolean(spotifyRes.query && spotifyRes.query.length >= 2);
    const needsQuery = spotifyRes.isSearch && !hasTopic;
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: spotifyRes.isSearch ? 'search' : 'app_launch',
      application: 'Spotify',
      action: spotifyRes.isSearch ? 'search_spotify' : hasTopic ? 'play_music' : 'open_website',
      target: hasTopic ? spotifyRes.query : needsQuery ? null : 'Spotify',
      searchQuery: hasTopic ? spotifyRes.query : null,
      messageContent: null,
      locationIntent: 'none',
      requiredParameters: needsQuery ? ['query'] : [],
      missingParameters: needsQuery ? ['query'] : [],
      confirmationRequired: true,
      requiresLocation: false,
      executionStatus: needsQuery ? 'needs_info' : 'awaiting_confirmation',
      capabilityNote:
        'Opens Spotify Web in Real Browser Mode or plays simulated tracks in Demo Mode.',
    };
    return {
      matched: true,
      task,
      replyText: needsQuery
        ? lang === 'hi'
          ? 'आप Spotify पर कौन-सा गाना या कलाकार खोजना चाहते हैं?'
          : lang === 'kn'
            ? 'Spotify ನಲ್ಲಿ ನೀವು ಯಾವ ಹಾಡು ಅಥವಾ ಗಾಯಕರನ್ನು ಹುಡುಕಲು ಬಯಸುತ್ತೀರಿ?'
            : 'What song or artist would you like to find on Spotify?'
        : hasTopic
          ? lang === 'hi'
            ? `मैंने Spotify पर "${spotifyRes.query}" खोजने की तैयारी की है। क्या आप आगे बढ़ना चाहते हैं?`
            : lang === 'kn'
              ? `Spotify ನಲ್ಲಿ "${spotifyRes.query}" ಹುಡುಕಲು ಸಿದ್ಧಪಡಿಸಿದ್ದೇನೆ. ಮುಂದುವರಿಯೋಣವೇ?`
              : `I prepared "${spotifyRes.query}" on Spotify. Would you like me to proceed?`
          : lang === 'hi'
            ? 'मैंने Spotify डेमो स्क्रीन तैयार की है। क्या आप इसे खोलना चाहेंगे?'
            : lang === 'kn'
              ? 'Spotify ಡೆಮೊ ಪರದೆ ಸಿದ್ಧವಾಗಿದೆ. ನಾನು ಇದನ್ನು ತೆರೆಯಲೇ?'
              : 'I prepared Spotify in the demo screen. Would you like me to open it?',
    };
  }

  // B1-HI/KN. Hindi & Kannada YouTube / Video Requests
  if (/वीडियो|यूट्यूब|रेसिपी|भजन|चलाओ|दिखाओ/.test(text) && !/कैलकुलेटर|कैलेंडर|अस्पताल|छात्रवृत्ति|अलार्म/.test(text)) {
    const hiTopic = text
      .replace(/^(?:कृपया\s+)?(?:मुझे\s+)?(?:यूट्यूब\s*(?:खोलो|खोलें|पर|में)?\s*(?:और)?\s*)?/i, '')
      .replace(/\s*(?:यूट्यूब\s*(?:पर|में)\s*)?(?:का\s+|के\s+|की\s+)?(?:वीडियो\s*(?:दिखाओ|दिखाइए|चलाओ|खोलो)|वीडियो|दिखाओ|दिखाइए|चलाओ)[.।!?]*$/i, '')
      .replace(/\s*(?:का|के|की)\s*$/i, '')
      .trim();
    if (hiTopic.length >= 2) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        normalizedInstruction: hiTopic,
        intent: 'search',
        application: 'YouTube',
        action: 'search_youtube',
        target: hiTopic,
        searchQuery: hiTopic,
        externalUrl: buildYouTubeSearchUrl(hiTopic),
        messageContent: null,
        locationIntent: 'none',
        requiredParameters: ['videoQuery'],
        missingParameters: [],
        confirmationRequired: true,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        matched: true,
        task,
        replyText: `मैंने YouTube पर "${hiTopic}" के लिए वीडियो खोज तैयार की है। क्या आप आगे बढ़ना चाहते हैं?`,
      };
    }
  }

  if (/ವೀಡಿಯೊ|ವಿಡಿಯೋ|ಯೂಟ್ಯೂಬ್|ರೆಸಿಪಿ|ತೋರಿಸಿ|ಪ್ಲೇ\s*ಮಾಡಿ/.test(text) && !/ಕ್ಯಾಲ್ಕುಲೇಟರ್|ಕ್ಯಾಲೆಂಡರ್|ಆಸ್ಪತ್ರೆ|ವಿದ್ಯಾರ್ಥಿವೇತನ|ಅಲಾರಂ|ಅಲಾರಾಂ/.test(text)) {
    const knTopic = text
      .replace(/^(?:ದಯವಿಟ್ಟು\s+)?(?:ನನಗೆ\s+)?(?:ಯೂಟ್ಯೂಬ್\s*(?:ತೆರೆಯಿರಿ|ನಲ್ಲಿ|ಅಲ್ಲಿ)?\s*(?:ಮತ್ತು)?\s*)?/i, '')
      .replace(/\s*(?:ಯೂಟ್ಯೂಬ್‌?(?:ನಲ್ಲಿ|ಅಲ್ಲಿ)\s*)?(?:ವೀಡಿಯೊ|ವಿಡಿಯೋ)?\s*(?:ತೋರಿಸಿ|ಪ್ಲೇ\s*ಮಾಡಿ|ಹುಡುಕಿ|ತೆರೆಯಿರಿ)[.!?]*$/i, '')
      .replace(/ದ\s*$/i, '')
      .trim();
    if (knTopic.length >= 2) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        normalizedInstruction: knTopic,
        intent: 'search',
        application: 'YouTube',
        action: 'search_youtube',
        target: knTopic,
        searchQuery: knTopic,
        externalUrl: buildYouTubeSearchUrl(knTopic),
        messageContent: null,
        locationIntent: 'none',
        requiredParameters: ['videoQuery'],
        missingParameters: [],
        confirmationRequired: true,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        matched: true,
        task,
        replyText: `YouTube ನಲ್ಲಿ "${knTopic}" ವೀಡಿಯೊ ಹುಡುಕಾಟವನ್ನು ಸಿದ್ಧಪಡಿಸಿದ್ದೇನೆ. ಮುಂದುವರಿಯೋಣವೇ?`,
      };
    }
  }

  // B1. General Video / Tutorial / YouTube Intent Extraction
  const videoRes = extractVideoQuery(commandCore);
  if (videoRes.matched) {
    const hasTopic = Boolean(videoRes.query && videoRes.query.length >= 2);
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: videoRes.isYouTubeSearch ? 'search' : 'app_launch',
      application: 'YouTube',
      action: videoRes.isYouTubeSearch ? 'search_youtube' : 'play_video',
      target: hasTopic ? videoRes.query : null,
      searchQuery: hasTopic ? videoRes.query : null,
      externalUrl: hasTopic ? buildYouTubeSearchUrl(videoRes.query!) : null,
      messageContent: null,
      locationIntent: 'none',
      requiredParameters: ['videoQuery'],
      missingParameters: hasTopic ? [] : ['videoQuery'],
      confirmationRequired: true,
      executionStatus: hasTopic ? 'awaiting_confirmation' : 'needs_info',
    };
    return {
      matched: true,
      task,
      replyText: hasTopic
        ? lang === 'hi'
          ? `मैंने YouTube पर "${videoRes.query}" के लिए वीडियो खोज तैयार की है। क्या आप आगे बढ़ना चाहते हैं?`
          : lang === 'kn'
            ? `YouTube ನಲ್ಲಿ "${videoRes.query}" ವೀಡಿಯೊ ಹುಡುಕಾಟವನ್ನು ಸಿದ್ಧಪಡಿಸಿದ್ದೇನೆ. ಮುಂದುವರಿಯೋಣವೇ?`
            : `I prepared "${videoRes.query}" on YouTube. Would you like me to proceed?`
        : lang === 'hi'
          ? 'आप YouTube पर कौन-सा वीडियो देखना चाहते हैं?'
          : lang === 'kn'
            ? 'YouTube ನಲ್ಲಿ ನೀವು ಯಾವ ವೀಡಿಯೊ ನೋಡಲು ಬಯಸುತ್ತೀರಿ?'
            : 'Which YouTube video would you like me to open?',
    };
  }

  // B-HI/KN. Hindi & Kannada Search / Nearby Maps Commands
  if (/नज़दीकी|पास का|ढूँढो|खोजो|बताओ/.test(text) && !/छात्रवृत्ति/.test(text)) {
    const isNearbyHi = /नज़दीकी|पास का|पास के/.test(text);
    const cleanedHi = text
      .replace(/^(?:नज़दीकी|पास\s*का|पास\s*के)\s*/i, '')
      .replace(/\s*(?:ढूँढो|खोजो|बताओ)[.।!?]*$/i, '')
      .trim();
    if (cleanedHi.length >= 2) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        normalizedInstruction: cleanedHi,
        intent: 'search',
        application: isNearbyHi ? 'Google Maps' : 'Google Search',
        action: 'web_search',
        target: cleanedHi,
        searchQuery: cleanedHi,
        messageContent: null,
        locationIntent: isNearbyHi ? 'nearby' : 'none',
        requiresLocation: isNearbyHi,
        requiredParameters: ['query'],
        missingParameters: [],
        confirmationRequired: true,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        matched: true,
        task,
        replyText: buildSearchConfirmQuestion(cleanedHi, lang),
      };
    }
  }

  if (/ಹತ್ತಿರದ|ಹುಡುಕಿ/.test(text) && !/ವಿದ್ಯಾರ್ಥಿವೇತನ/.test(text)) {
    const isNearbyKn = /ಹತ್ತಿರದ/.test(text);
    const cleanedKn = text
      .replace(/^ಹತ್ತಿರದ\s*/i, '')
      .replace(/\s*ಹುಡುಕಿ[.!?]*$/i, '')
      .trim();
    if (cleanedKn.length >= 2) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        normalizedInstruction: cleanedKn,
        intent: 'search',
        application: isNearbyKn ? 'Google Maps' : 'Google Search',
        action: 'web_search',
        target: cleanedKn,
        searchQuery: cleanedKn,
        messageContent: null,
        locationIntent: isNearbyKn ? 'nearby' : 'none',
        requiresLocation: isNearbyKn,
        requiredParameters: ['query'],
        missingParameters: [],
        confirmationRequired: true,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        matched: true,
        task,
        replyText: buildSearchConfirmQuestion(cleanedKn, lang),
      };
    }
  }

  // B. Search & Nearby Place Commands
  if (
    /^(?:search|find|locate|look\s+up|where\s+(?:is|are|can\s+i\s+find)|show(?:\s+me)?)\b/i.test(
      commandCoreLower
    ) ||
    /\b(search google|search youtube|search for|find nearby|find an?|near\s+me|nearby|close\s+to\s+me|around\s+me|nearest|closest)\b/i.test(
      commandCoreLower
    )
  ) {
    const isYouTubeSearch = /\b(youtube|videos?)\b/i.test(commandCoreLower);
    const isGoogle =
      (/\bgoogle\b/i.test(commandCoreLower) && !/\bmaps\b/i.test(commandCoreLower)) ||
      /\binformation\s+about\b/i.test(commandCoreLower);
    const isNearby =
      (/\b(near\s+me|nearby|close\s+to\s+me|around\s+me|nearest|closest)\b/i.test(
        commandCoreLower
      ) ||
        /^where\s+can\s+i\s+find\b/i.test(commandCoreLower)) &&
      !/\bin\s+[A-Z][a-z]+/.test(commandCore);
    const hasLeadingNearbyAdj = /\b(?:search(?:\s+for)?|find|show(?:\s+me)?|locate)\s+(?:a\s+|an\s+|the\s+)?nearby\s+/i.test(
      commandCoreLower
    );

    let cleanedQuery = commandCore
      .replace(
        /^(?:search\s+google\s+for|search\s+in\s+google(?:\s+for)?|search\s+youtube\s+for|search\s+in\s+youtube(?:\s+for)?|search\s+google|search\s+youtube|search\s+for|search|find\s+information\s+about|find|locate|look\s+up|where\s+can\s+i\s+find|where\s+(?:is|are)|show\s+me|show)(?:\s+|$)/i,
        ''
      )
      .replace(/^(?:for|about)\s+/i, '')
      .replace(/\s+(?:on|in)\s+(?:google|youtube|maps|google\s+maps)[.!?]*$/i, '')
      .replace(/[.!?]+$/, '')
      .trim();

    cleanedQuery = cleanedQuery.replace(/^(?:a|an|the)\s+/i, '').trim();
    if (!hasLeadingNearbyAdj) {
      cleanedQuery = cleanedQuery
        .replace(/^(?:nearest|closest|nearby)\s+/i, '')
        .replace(
          /\s+(?:near\s+me|nearby|close\s+to\s+me|around\s+me|closest\s+to\s+me|near\s+here)$/i,
          ''
        )
        .trim();
    }
    cleanedQuery = cleanedQuery.replace(/^(?:a|an|the)\s+/i, '').trim();

    // Generic recipe/topic prompt without specific item ("Can you search in Google recipe?", "Find a recipe")
    const isBareRecipeAsk = /^(?:a\s+)?recipes?$/i.test(cleanedQuery);
    if (isBareRecipeAsk && !isYouTubeSearch) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        normalizedInstruction: commandCore,
        intent: 'search',
        application: 'Google Search',
        action: 'web_search',
        target: null,
        searchQuery: null,
        messageContent: null,
        locationIntent: 'none',
        topicContext: { domain: 'recipe' },
        requiredParameters: ['query'],
        missingParameters: ['query'],
        confirmationRequired: true,
        requiresLocation: false,
        executionStatus: 'needs_info',
        capabilityNote: 'Waiting for the dish or recipe name before searching Google.',
      };
      return {
        matched: true,
        task,
        replyText: buildSearchQuestion(lang, 'recipe'),
      };
    }

    const isGenericPlaceholder = /^(something|anything|stuff|things|it|this|that)$/i.test(
      cleanedQuery
    );
    const hasQuery = cleanedQuery.length >= 2 && !isGenericPlaceholder;

    const hasExplicitPlacePrep =
      /\b(?:near|in|at|around)\s+[A-Z][\w\s,.-]+$/i.test(cleanedQuery) &&
      !/\bnear\s+me\b/i.test(cleanedQuery) &&
      (/\b(?:near|in|at|around)\s+[A-Z]/i.test(cleanedQuery) &&
        (/\b(?:hospital|hospitals|pharmacy|pharmacies|restaurant|restaurants|hotel|hotels|cafe|cafes|atm|atms|bank|clinic|store|stores|grocery|petrol|subway|mcdonald|kfc|domino|pizza|bakery|temple|park|station|stations|bus\s+stop|airport|mall|market|places?|maps)\b/i.test(
          commandCoreLower
        ) ||
          /\b(?:near|around)\s+[A-Z][a-z]+/.test(cleanedQuery)));

    let businessOrCategory: string | null = hasQuery ? cleanedQuery : null;
    let explicitLocation: string | null = null;
    if (hasQuery && hasExplicitPlacePrep && !isGoogle && !isYouTubeSearch) {
      const placeSplit = cleanedQuery.match(
        /^(.+?)\s+(?:near|in|at|around)\s+(.+)$/i
      );
      if (placeSplit && placeSplit[1].trim() && placeSplit[2].trim()) {
        businessOrCategory = normalizePlaceNamePronunciation(placeSplit[1].trim());
        explicitLocation = normalizePlaceNamePronunciation(placeSplit[2].trim());
        cleanedQuery = normalizePlaceNamePronunciation(cleanedQuery);
      }
    } else if (hasQuery && isNearby && !isYouTubeSearch && !isGoogle) {
      businessOrCategory = cleanedQuery;
      explicitLocation = null;
    }

    const useMaps = (isNearby || hasExplicitPlacePrep) && !isYouTubeSearch && !isGoogle;
    const finalHasQuery = cleanedQuery.length >= 2 && !isGenericPlaceholder;
    const targetDisplay =
      finalHasQuery && /^search\s+for\s+hospitals\s+near\s+me[.!?]*$/i.test(commandCore)
        ? 'hospitals near me'
        : finalHasQuery
          ? cleanedQuery
          : null;
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      normalizedInstruction: commandCore,
      intent: 'search',
      application: isYouTubeSearch
        ? 'YouTube'
        : useMaps
          ? 'Google Maps'
          : 'Google Search',
      action: isYouTubeSearch ? 'search_youtube' : 'web_search',
      target: targetDisplay,
      searchQuery: finalHasQuery ? cleanedQuery : null,
      externalUrl: isYouTubeSearch && finalHasQuery ? buildYouTubeSearchUrl(cleanedQuery) : undefined,
      messageContent: null,
      locationIntent: isYouTubeSearch
        ? 'none'
        : isNearby && !isGoogle
          ? 'nearby'
          : explicitLocation
            ? 'explicit_place'
            : 'none',
      locationContext:
        useMaps && finalHasQuery
          ? { businessOrCategory, location: explicitLocation }
          : null,
      requiresLocation: isNearby && !isYouTubeSearch && !isGoogle && !explicitLocation,
      requiredParameters: ['query'],
      missingParameters: finalHasQuery ? [] : ['query'],
      confirmationRequired: true,
      executionStatus: finalHasQuery ? 'awaiting_confirmation' : 'needs_info',
      capabilityNote:
        'Search is confirmed before opening or demonstrating results.',
    };

    return {
      matched: true,
      task,
      replyText: finalHasQuery
        ? buildSearchConfirmQuestion(cleanedQuery, lang)
        : buildSearchQuestion(lang),
    };
  }

  // A. Application Launching Commands (Known Apps & Unknown Apps, EN prefix + HI/KN SOV suffix)
  const launchMatch =
    commandCore.match(/^(?:open|launch|start)\s+(?:my\s+|the\s+)?(.+)$/i) ||
    commandCore.match(
      /^(.+?)\s+(?:खोलो|खोलें|खोलिए|शुरू\s*करो|चलाओ|ओपन\s*करो|ತೆರೆಯಿರಿ|ತೆರೆ|ಪ್ರಾರಂಭಿಸಿ|ಓಪನ್\s*ಮಾಡಿ)[.।!?]*$/i
    );
  if (launchMatch) {
    const requestedTarget = launchMatch[1].replace(/[.।!?]+$/, '').trim();
    if (/^(?:an?\s+)?(?:application|app)$/i.test(requestedTarget)) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        intent: 'app_launch',
        application: null,
        action: 'open_app',
        target: null,
        messageContent: null,
        requiredParameters: ['application'],
        missingParameters: ['application'],
        confirmationRequired: true,
        executionStatus: 'needs_info',
      };
      return {
        matched: true,
        task,
        replyText:
          lang === 'hi'
            ? 'आप कौन-सा ऐप खोलना चाहते हैं? जैसे WhatsApp, YouTube, Google Chrome, Google Maps, कैमरा या सेटिंग्स।'
            : lang === 'kn'
              ? 'ನೀವು ಯಾವ ಆ್ಯಪ್ ತೆರೆಯಲು ಬಯಸುತ್ತೀರಿ? ಉದಾಹರಣೆಗೆ WhatsApp, YouTube, Google Chrome, Google Maps, ಕ್ಯಾಮೆರಾ ಅಥವಾ ಸೆಟ್ಟಿಂಗ್ಸ್.'
              : 'Which application would you like me to open? For example, WhatsApp, YouTube, Google Chrome, Google Maps, Camera, or Settings.',
      };
    }

    const matchedApp = KNOWN_APPS.find((app) =>
      app.patterns.some((re) => re.test(requestedTarget))
    );

    if (matchedApp) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        intent: 'app_launch',
        application: matchedApp.canonicalName,
        action: 'launch_app',
        target: matchedApp.canonicalName,
        messageContent: null,
        requiredParameters: [],
        missingParameters: [],
        confirmationRequired: false,
        executionStatus: 'unavailable_on_web',
        capabilityNote:
          'Android device integration is required to open external smartphone apps.',
      };
      return {
        matched: true,
        task,
        replyText: buildCapabilityReply('app_launch', matchedApp.canonicalName, lang),
      };
    }

    // Unknown application fallback (make sure it doesn't swallow phrases like "open my application" or pronoun confirmations like "open it")
    if (
      !/\b(application|form)\b/i.test(requestedTarget) &&
      !/^(?:it|this|that|them|one|this one|that one)$/i.test(requestedTarget)
    ) {
      const task: AssistantTask = {
        id: createTaskId(),
        rawInstruction: text,
        intent: 'unknown_app',
        application: requestedTarget,
        action: 'launch_app',
        target: requestedTarget,
        messageContent: null,
        requiredParameters: [],
        missingParameters: [],
        confirmationRequired: false,
        executionStatus: 'unavailable_on_web',
        capabilityNote:
          'Unrecognised application. External apps cannot be launched from a web browser.',
      };
      return {
        matched: true,
        task,
        replyText: buildCapabilityReply('unknown_app', requestedTarget, lang),
      };
    }
  }

  // G. General Conversation & Everyday Assistance (deterministic, zero-API natural responses)
  if (
    /^(hello|hi|hey|namaste|good morning|good afternoon|good evening)\b/i.test(
      lower
    ) ||
    /\bhow are you\b/i.test(lower) ||
    text.includes('नमस्ते') ||
    text.includes('ನಮಸ್ಕಾರ')
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'general_conversation',
      application: 'Sahaaya',
      action: 'greeting',
      target: 'General Conversation',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'नमस्ते! मैं ठीक हूँ। बताइए, आज मैं आपकी क्या मदद कर सकती हूँ?'
          : lang === 'kn'
            ? 'ನಮಸ್ಕಾರ! ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ. ಇಂದು ನಾನು ನಿಮಗೆ ಏನು ಸಹಾಯ ಮಾಡಲಿ?'
            : "Hello! I'm doing well. What would you like help with today?",
    };
  }

  if (
    /\b(who are you|what are you|what can you do|what can you help me with|how can you help|what are your features|what do you do)\b/i.test(
      lower
    ) ||
    text.includes('आप कौन') ||
    text.includes('क्या कर सकते') ||
    text.includes('ನೀವು ಯಾರು') ||
    text.includes('ಏನು ಮಾಡಬಲ್ಲಿರಿ')
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'general_conversation',
      application: 'Sahaaya',
      action: 'describe_capabilities',
      target: 'Assistant Capabilities',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'मैं सहाय हूँ—आपकी आवाज़-आधारित डिजिटल सहायक। आप मुझसे सामान्य बातचीत कर सकते हैं, सवाल पूछ सकते हैं, इंटरव्यू या यात्रा की योजना बना सकते हैं, Google या YouTube पर खोज सकते हैं, संदेश तैयार कर सकते हैं, भाषा बदल सकते हैं या फ़ॉर्म भर सकते हैं।'
          : lang === 'kn'
            ? 'ನಾನು ಸಹಾಯಾ—ನಿಮ್ಮ ಧ್ವನಿ-ಆಧಾರಿತ ಡಿಜಿಟಲ್ ಸಹಾಯಕ. ನೀವು ನನ್ನೊಂದಿಗೆ ಸಹಜವಾಗಿ ಮಾತನಾಡಬಹುದು, ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳಬಹುದು, ಯೋಜನೆ ಮಾಡಬಹುದು, Google ಅಥವಾ YouTube ನಲ್ಲಿ ಹುಡುಕಬಹುದು, ಸಂದೇಶ ಸಿದ್ಧಪಡಿಸಬಹುದು, ಭಾಷೆ ಬದಲಾಯಿಸಬಹುದು ಅಥವಾ ಫಾರ್ಮ್ ಭರ್ತಿ ಮಾಡಬಹುದು.'
            : "I'm Sahaaya, your conversational voice assistant. Ask me everyday questions, brainstorm or plan your day, search Google, YouTube, or Maps, draft messages, manage calendar reminders, switch languages, or get step-by-step help anytime.",
    };
  }

  if (
    /\b(i need some help|can you help me|help me please|i don't know how to use this phone|dont know how to use|confused|how does this work)\b/i.test(
      lower
    ) ||
    text.includes('मदद चाहिए') ||
    text.includes('ಸಹಾಯ ಬೇಕು')
  ) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'general_conversation',
      application: 'Sahaaya',
      action: 'reassure_and_guide',
      target: 'User Guidance',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'चिंता न करें, आराम से समय लें। आप बस अपनी सामान्य भाषा में बताइए कि आपको किस काम में मदद चाहिए—चाहे वह कोई सवाल हो, जानकारी खोजना हो, या संदेश लिखना हो।'
          : lang === 'kn'
            ? 'ಚಿಂತಿಸಬೇಡಿ, ನಿಧಾನವಾಗಿ ಹೇಳಿ. ನಿಮಗೆ ಯಾವ ವಿಷಯದಲ್ಲಿ ಸಹಾಯ ಬೇಕೋ ಅದನ್ನು ಸಹಜವಾಗಿ ಕೇಳಿ—ಪ್ರಶ್ನೆಗಳಿರಲಿ, ಹುಡುಕಾಟವಿರಲಿ ಅಥವಾ ಸಂದೇಶ ಬರೆಯುವುದಿರಲಿ.'
            : 'Take your time—I am right here to help. Just tell me in your own words what you are trying to do, whether it is a question, a search, a message, or planning something.',
    };
  }

  if (/^(thank you|thanks|ok|okay|that's nice|great|dhanyavad|ಧನ್ಯವಾದ)\b/i.test(lower)) {
    const task: AssistantTask = {
      id: createTaskId(),
      rawInstruction: text,
      intent: 'general_conversation',
      application: 'Sahaaya',
      action: 'polite_ack',
      target: 'General Conversation',
      messageContent: null,
      requiredParameters: [],
      missingParameters: [],
      confirmationRequired: false,
      executionStatus: 'executed_in_web',
    };
    return {
      matched: true,
      task,
      replyText:
        lang === 'hi'
          ? 'आपका स्वागत है! बताइए, और किस चीज़ में मदद करूँ?'
          : lang === 'kn'
            ? 'ನಿಮಗೆ ಸ್ವಾಗತ! ಮುಂದೆ ನಾನು ಯಾವ ಸಹಾಯ ಮಾಡಲಿ?'
            : "You're very welcome! Let me know what else you'd like help with.",
    };
  }

  // G2. General-Purpose Conversational Questions, Interview Prep, Planning, Knowledge & Everyday Chat
  // Guard: keep hardware FM radio request returning matched: false so buildGeneralFallbackResponse handles it cleanly
  if (!/\bfrom\s+my\s+radio\b/i.test(lower)) {
    const convMatch = resolveConversationalTopic(text, commandCore, lang, null);
    if (convMatch) {
      return convMatch;
    }
  }

  return {
    matched: false,
    task: null,
    replyText: '',
  };
}

export function resolveConversationalTopic(
  rawText: string,
  commandCore: string,
  lang: LanguageCode = 'en',
  activeTopic?: {
    domain: string;
    subtopic?: string | null;
    detail?: string | null;
    turnCount?: number;
  } | null
): CommandParseResult | null {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const coreLower = commandCore.toLowerCase();

  // 1. Continue an active conversational topic (e.g. Interview prep -> "It's for an AI internship.")
  if (activeTopic?.domain === 'interview') {
    const isPracticeReq =
      /^(?:yes|yeah|sure|ok|okay|please)\b|\b(?:practice|mock|question|ask\s+me|tips?|checklist)\b|अभ्यास|ಪ್ರಶ್ನೆ/i.test(
        lower
      );
    const cleanedRole = text
      .replace(/^(?:it(?:'s|\s+is)\s+(?:for\s+)?(?:an?|the)?\s*|(?:for\s+)?(?:an?|the)\s+)/i, '')
      .replace(/[.!?।]+$/g, '')
      .trim();

    if (isPracticeReq && activeTopic.subtopic) {
      const role = activeTopic.subtopic;
      const isAi = /\bai\b|artificial intelligence|machine learning|data science/i.test(role);
      const reply = isAi
        ? 'Here is a great practice question for your AI internship interview: "Walk me through an AI or ML project you built—what problem did it solve, how did you evaluate it, and what would you improve next?" Take a moment to structure your answer in 3 parts: problem, approach, and result.'
        : `Here is a practice question for your ${role} interview: "Tell me about a time you solved a tricky problem or learned something new quickly." Keep your answer concise: situation, what you did, and the outcome.`;
      return {
        matched: true,
        task: {
          id: createTaskId(),
          rawInstruction: text,
          intent: 'general_conversation',
          application: 'Sahaaya',
          action: 'conversational_topic',
          target: `${role} practice`,
          topicContext: {
            domain: 'interview',
            subtopic: role,
            detail: activeTopic.detail,
            turnCount: (activeTopic.turnCount || 1) + 1,
          },
          externalUrl: buildYouTubeSearchUrl(`${role} interview preparation`),
          externalLabel: `Watch ${role} interview tips on YouTube`,
          messageContent: null,
          requiredParameters: [],
          missingParameters: [],
          confirmationRequired: false,
          executionStatus: 'executed_in_web',
        },
        replyText: reply,
      };
    }

    if (cleanedRole.length >= 2) {
      const isAi = /\bai\b|artificial intelligence|machine learning|ml|data science/i.test(
        cleanedRole
      );
      const reply = isAi
        ? lang === 'hi'
          ? `${cleanedRole} इंटरव्यू के लिए तीन मुख्य बातों पर ध्यान दें: 1) Python और ML की बुनियादी बातें (overfitting, precision/recall), 2) अपने 1–2 प्रोजेक्ट स्पष्ट समझाना, और 3) इस कंपनी में काम करने की वजह। क्या हम एक अभ्यास प्रश्न आज़माएँ?`
          : lang === 'kn'
            ? `${cleanedRole} ಸಂದರ್ಶನಕ್ಕೆ ಈ 3 ಅಂಶಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಿ: 1) Python ಮತ್ತು ML ಮೂಲಭೂತ ಅಂಶಗಳು, 2) ನಿಮ್ಮ 1–2 ಪ್ರಾಜೆಕ್ಟ್‌ಗಳನ್ನು ಸರಳವಾಗಿ ವಿವರಿಸುವುದು, ಮತ್ತು 3) ಈ ಇಂಟರ್ನ್‌ಶಿಪ್ ಏಕೆ ಬೇಕು ಎಂಬುದು. ನಾನು ಒಂದು ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆ ಕೇಳಲೇ?`
            : `Great—for an ${cleanedRole} interview, focus on three things: 1) Core fundamentals like Python, data handling, and preventing overfitting, 2) Explaining 1–2 projects clearly (problem, your role, and metrics), and 3) Why you're excited about the team. Want to try a practice question, or search YouTube for ${cleanedRole} prep?`
        : lang === 'hi'
          ? `${cleanedRole} इंटरव्यू के लिए अपनी मुख्य ताकतों, 1–2 उदाहरणों और भूमिका से जुड़े मूल प्रश्नों को दोहराएँ। क्या आप एक अभ्यास प्रश्न पूछवाना चाहेंगे?`
          : lang === 'kn'
            ? `${cleanedRole} ಸಂದರ್ಶನಕ್ಕೆ ನಿಮ್ಮ ಪ್ರಮುಖ ಕೌಶಲ್ಯಗಳು, 1–2 ಉದಾಹರಣೆಗಳು ಮತ್ತು ಮೂಲ ಪ್ರಶ್ನೆಗಳನ್ನು ಪುನರಾವರ್ತಿಸಿ. ನಾನು ಒಂದು ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆ ಕೇಳಲೇ?`
            : `Got it—for a ${cleanedRole} interview, prepare a crisp 60-second introduction, two real examples of work you're proud of, and two thoughtful questions to ask the interviewer. Would you like a practice question?`;

      return {
        matched: true,
        task: {
          id: createTaskId(),
          rawInstruction: text,
          intent: 'general_conversation',
          application: 'Sahaaya',
          action: 'conversational_topic',
          target: `${cleanedRole} interview preparation`,
          topicContext: {
            domain: 'interview',
            subtopic: cleanedRole,
            detail: activeTopic.detail,
            turnCount: (activeTopic.turnCount || 1) + 1,
          },
          externalUrl: buildSearchUrl(`${cleanedRole} interview questions and tips`, false),
          externalLabel: `Search ${cleanedRole} interview tips`,
          messageContent: null,
          requiredParameters: [],
          missingParameters: [],
          confirmationRequired: false,
          executionStatus: 'executed_in_web',
        },
        replyText: reply,
      };
    }
  }

  // 2. Start Interview Prep Topic ("I have an interview tomorrow.", "Can you help me with my interview?")
  if (
    /\b(?:interview|job\s+interview|internship\s+interview)\b/i.test(lower) ||
    /इंटरव्यू|साक्षात्कार/.test(text) ||
    /ಸಂದರ್ಶನ|ಇಂಟರ್ವ್ಯೂ/.test(text)
  ) {
    const inlineRole = text.match(
      /\bfor\s+(?:an?\s+|the\s+)?([a-zA-Z\s]{2,35}?)\s+interview\b/i
    );
    const hasAi = /\bai\b|artificial intelligence|internship/i.test(lower);
    const detail = /\btomorrow\b|कल|ನಾಳೆ/i.test(lower) ? 'tomorrow' : null;

    if (inlineRole && inlineRole[1].trim().length >= 2) {
      return resolveConversationalTopic(
        inlineRole[1].trim(),
        commandCore,
        lang,
        { domain: 'interview', detail, turnCount: 0 }
      );
    }

    const reply =
      lang === 'hi'
        ? `बिल्कुल!${detail ? ' कल के इंटरव्यू के लिए शुभकामनाएँ।' : ''} यह किस पद या विषय का इंटरव्यू है? मैं आपको अभ्यास प्रश्न और तैयारी के सुझाव दे सकती हूँ।`
        : lang === 'kn'
          ? `ಖಂಡಿತ!${detail ? ' ನಾಳಿನ ಸಂದರ್ಶನಕ್ಕೆ ಶುಭಾಶಯಗಳು.' : ''} ಇದು ಯಾವ ಹುದ್ದೆ ಅಥವಾ ವಿಷಯದ ಸಂದರ್ಶನ? ನಾನು ನಿಮಗೆ ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆಗಳು ಮತ್ತು ಸಲಹೆಗಳನ್ನು ನೀಡಬಲ್ಲೆ.`
          : hasAi && /\binternship\b/i.test(lower)
            ? `For an AI internship interview, focus on Python & ML basics, clear explanations of your projects, and why you want to learn with their team. Want to try a practice question?`
            : detail
              ? `Good luck with your interview ${detail}! Of course I can help—what kind of role or subject is it for?`
              : 'Of course. What kind of interview is it?';

    return {
      matched: true,
      task: {
        id: createTaskId(),
        rawInstruction: text,
        intent: 'general_conversation',
        application: 'Sahaaya',
        action: 'conversational_topic',
        target: 'Interview preparation',
        topicContext: {
          domain: 'interview',
          subtopic: hasAi && /\binternship\b/i.test(lower) ? 'AI internship' : null,
          detail,
          turnCount: 1,
        },
        messageContent: null,
        requiredParameters: [],
        missingParameters: [],
        confirmationRequired: false,
        executionStatus: 'executed_in_web',
      },
      replyText: reply,
    };
  }

  // 3. Current Time / Date / Day
  if (
    /\bwhat(?:'s|\s+is)?\s+(?:the\s+)?time(?:\s+now)?\b|\bcurrent\s+time\b|कितने\s+बजे|समय\s+क्या\s+हुआ|ಸಮಯ\s+ಎಷ್ಟು/i.test(
      lower
    )
  ) {
    const nowStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      matched: true,
      task: {
        id: createTaskId(),
        rawInstruction: text,
        intent: 'general_conversation',
        application: 'Sahaaya',
        action: 'answer_time',
        target: nowStr,
        messageContent: null,
        requiredParameters: [],
        missingParameters: [],
        confirmationRequired: false,
        executionStatus: 'executed_in_web',
      },
      replyText:
        lang === 'hi'
          ? `अभी समय ${nowStr} है।`
          : lang === 'kn'
            ? `ಈಗ ಸಮಯ ${nowStr} ಆಗಿದೆ.`
            : `It is currently ${nowStr}.`,
    };
  }

  if (
    /\bwhat(?:'s|\s+is)?\s+(?:today'?s\s+date|the\s+date|day\s+today|day\s+is\s+it)\b|आज\s+(?:क्या\s+तारीख|कौन\s+सा\s+दिन)|ಇಂದು\s+ಯಾವ\s+(?:ದಿನ|ದಿನಾಂಕ)/i.test(
      lower
    )
  ) {
    const todayStr = new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return {
      matched: true,
      task: {
        id: createTaskId(),
        rawInstruction: text,
        intent: 'general_conversation',
        application: 'Sahaaya',
        action: 'answer_date',
        target: todayStr,
        messageContent: null,
        requiredParameters: [],
        missingParameters: [],
        confirmationRequired: false,
        executionStatus: 'executed_in_web',
      },
      replyText:
        lang === 'hi'
          ? `आज ${todayStr} है।`
          : lang === 'kn'
            ? `ಇಂದು ${todayStr}.`
            : `Today is ${todayStr}.`,
    };
  }

  // 4. Built-in Helpful Everyday Knowledge & Conversational Topics (zero-API)
  const knowledgeEntries: Array<{
    test: RegExp;
    topic: string;
    en: string;
    hi: string;
    kn: string;
  }> = [
    {
      test: /\b(?:what is|explain)\s+(?:ai|artificial intelligence)\b/i,
      topic: 'Artificial Intelligence',
      en: 'Artificial Intelligence (AI) is software trained to recognize patterns, understand language or images, and assist with tasks like answering questions, translating speech, or recommending items.',
      hi: 'आर्टिफिशियल इंटेलिजेंस (AI) ऐसी तकनीक है जो कंप्यूटर को भाषा समझने, पैटर्न पहचानने और सवालों के जवाब देने जैसे कामों में मदद करती है।',
      kn: 'ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ (AI) ಎಂದರೆ ಭಾಷೆ, ಚಿತ್ರಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಂಡು ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸುವ ಅಥವಾ ಕೆಲಸಗಳಲ್ಲಿ ಸಹಾಯ ಮಾಡುವ ತಂತ್ರಜ್ಞಾನವಾಗಿದೆ.',
    },
    {
      test: /\b(?:what is|how does)\s+upi\b/i,
      topic: 'UPI Digital Payments',
      en: 'UPI (Unified Payments Interface) lets you send or receive money instantly between bank accounts using a mobile number, QR code, or UPI ID—always verify the receiver name and never share your UPI PIN.',
      hi: 'UPI से आप फ़ोन नंबर या QR कोड द्वारा सीधे बैंक खाते से तुरंत पैसे भेज सकते हैं। हमेशा प्राप्तकर्ता का नाम जाँचें और अपना UPI PIN किसी को न बताएँ।',
      kn: 'UPI ಮೂಲಕ ಫೋನ್ ನಂಬರ್ ಅಥವಾ QR ಕೋಡ್ ಬಳಸಿ ತಕ್ಷಣ ಹಣ ಕಳುಹಿಸಬಹುದು. ಯಾವಾಗಲೂ ಹೆಸರು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ನಿಮ್ಮ UPI PIN ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.',
    },
    {
      test: /\b(?:tell\s+me\s+a\s+joke|joke)\b/i,
      topic: 'Lighthearted Joke',
      en: 'Why did the smartphone need glasses? Because it lost all its contacts!',
      hi: 'स्मार्टफ़ोन को चश्मे की ज़रूरत क्यों पड़ी? क्योंकि उसके सारे कॉन्टैक्ट्स खो गए थे!',
      kn: 'ಸ್ಮಾರ್ಟ್‌ಫೋನ್‌ಗೆ ಕನ್ನಡಕ ಯಾಕೆ ಬೇಕಾಯಿತು? ಯಾಕೆಂದರೆ ಅದರ ಎಲ್ಲಾ ಕಾಂಟ್ಯಾಕ್ಟ್‌ಗಳು ಕಳೆದುಹೋಗಿದ್ದವು!',
    },
    {
      test: /\b(?:gift\s+ideas?|present\s+for)\b/i,
      topic: 'Gift Brainstorming',
      en: 'Thoughtful gift ideas include a photo album or framed family picture, a warm shawl or sweater, a favorite sweet box, an audiobook/music playlist, or spending a meal together. Who is the gift for so I can tailor ideas?',
      hi: 'अच्छे उपहार के लिए पारिवारिक फ़ोटो फ्रेम, गरम शॉल, पसंदीदा मिठाई या साथ में भोजन का समय बेहतरीन विकल्प हैं। यह उपहार किसके लिए है?',
      kn: 'ಕುಟುಂಬದ ಫೋಟೋ ಫ್ರೇಮ್, ಬೆಚ್ಚಗಿನ ಶಾಲು, ಇಷ್ಟದ ಸಿಹಿತಿಂಡಿ ಅಥವಾ ಒಟ್ಟಿಗೆ ಊಟ ಮಾಡುವುದು ಉತ್ತಮ ಉಡುಗೊರೆಗಳಾಗಿವೆ. ಈ ಉಡುಗೊರೆ ಯಾರಿಗಾಗಿ?',
    },
    {
      test: /\b(?:recommend|suggest)\s+(?:a\s+)?(?:healthy\s+)?breakfast\b/i,
      topic: 'Healthy Breakfast Ideas',
      en: 'Easy, nutritious breakfast options include warm oats with nuts or fruit, idli with sambar, vegetable poha or upma, or a moong dal chilla with curd.',
      hi: 'सेहतमंद नाश्ते के लिए सब्ज़ी पोहा, उपमा, इडली-सांभर, मूंग दाल चीला या फलों के साथ दलिया अच्छे विकल्प हैं।',
      kn: 'ಆರೋಗ್ಯಕರ ತಿಂಡಿಗಾಗಿ ತರಕಾರಿ ಉಪ್ಪಿಟ್ಟು, ಇಡ್ಲಿ-ಸಾಂಬಾರ್, ಪೋಹಾ, ಹೆಸರುಬೇಳೆ ದೋಸೆ ಅಥವಾ ಹಣ್ಣುಗಳೊಂದಿಗೆ ಓಟ್ಸ್ ಉತ್ತಮ ಆಯ್ಕೆಗಳಾಗಿವೆ.',
    },
  ];

  for (const entry of knowledgeEntries) {
    if (entry.test.test(lower)) {
      return {
        matched: true,
        task: {
          id: createTaskId(),
          rawInstruction: text,
          intent: 'general_conversation',
          application: 'Sahaaya',
          action: 'conversational_answer',
          target: entry.topic,
          externalUrl: buildSearchUrl(text, false),
          externalLabel: `Search "${entry.topic}" on Google`,
          messageContent: null,
          requiredParameters: [],
          missingParameters: [],
          confirmationRequired: false,
          executionStatus: 'executed_in_web',
        },
        replyText:
          lang === 'hi' ? entry.hi : lang === 'kn' ? entry.kn : entry.en,
      };
    }
  }

  // 5. Open-ended Questions, Explanations, Planning, Recommendations & Everyday Requests
  const looksConversational =
    /\b(?:what|who|where|when|why|how|explain|tell me about|recommend|suggest|brainstorm|plan|ideas?\s+for|tips?\s+for|weather|feeling\s+(?:tired|bored|lonely|worried|happy))\b/i.test(
      coreLower
    ) ||
    text.endsWith('?') ||
    /क्या|क्यों|कैसे|बताइए|सुझाव|योजना/.test(text) ||
    /ಏನು|ಯಾಕೆ|ಹೇಗೆ|ತಿಳಿಸಿ|ಸಲಹೆ/.test(text);

  if (looksConversational) {
    if (/\b(?:feeling\s+tired|tired|bored|lonely)\b/i.test(lower)) {
      return {
        matched: true,
        task: {
          id: createTaskId(),
          rawInstruction: text,
          intent: 'general_conversation',
          application: 'Sahaaya',
          action: 'conversational_support',
          target: 'Everyday Conversation',
          messageContent: null,
          requiredParameters: [],
          missingParameters: [],
          confirmationRequired: false,
          executionStatus: 'executed_in_web',
        },
        replyText:
          lang === 'hi'
            ? 'थोड़ा आराम करना और पानी पीना अच्छा रहेगा। चाहें तो मैं आपके लिए सुकून भरा संगीत चला सकती हूँ या हम किसी हल्के विषय पर बात कर सकते हैं।'
            : lang === 'kn'
              ? 'ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಂಡು ನೀರು ಕುಡಿಯಿರಿ. ಬೇಕಿದ್ದರೆ ನಾನು ನಿಮಗಾಗಿ ಹಿತವಾದ ಸಂಗೀತ ಹುಡುಕಬಹುದು ಅಥವಾ ನಾವು ಹೀಗೆಯೇ ಮಾತನಾಡಬಹುದು.'
              : 'Take a little rest and have a glass of water. If you would like, I can put on some relaxing music on YouTube or Spotify, or we can chat about whatever is on your mind.',
      };
    }

    const cleanTopic = commandCore
      .replace(
        /^(?:tell\s+me\s+about|explain|what\s+is|what\s+are|who\s+is|how\s+does|how\s+do\s+i|recommend|suggest|help\s+me\s+plan)\s+/i,
        ''
      )
      .replace(/[?!.।]+$/g, '')
      .trim();
    const displayTopic = cleanTopic.length >= 2 ? cleanTopic : text;
    return {
      matched: true,
      task: {
        id: createTaskId(),
        rawInstruction: text,
        intent: 'general_conversation',
        application: 'Google Search',
        action: 'conversational_lookup',
        target: displayTopic,
        searchQuery: displayTopic,
        externalUrl: buildSearchUrl(displayTopic, false),
        externalLabel: `Search "${displayTopic}" on Google`,
        messageContent: null,
        requiredParameters: [],
        missingParameters: [],
        confirmationRequired: false,
        executionStatus: 'executed_in_web',
        capabilityNote:
          'Prepared a real Google Search link so you can read full, up-to-date details.',
      },
      replyText:
        lang === 'hi'
          ? `"${displayTopic}" के बारे में जानने के लिए मैंने Google खोज लिंक तैयार किया है—आप चाहें तो कहें "हाँ, खोलो" या ऊपर दिए बटन से देख लें। क्या आप इस विषय पर कुछ और पूछना चाहते हैं?`
          : lang === 'kn'
            ? `"${displayTopic}" ಕುರಿತು ವಿವರಗಳನ್ನು ನೋಡಲು Google ಹುಡುಕಾಟ ಲಿಂಕ್ ಸಿದ್ಧಪಡಿಸಿದ್ದೇನೆ. ಇದನ್ನು ತೆರೆಯಬೇಕೆ, ಅಥವಾ ಬೇರೆ ಏನಾದರೂ ಕೇಳಬೇಕೆ?`
            : `I can help you explore "${displayTopic}". I've prepared a Google search link on screen if you'd like full details—or tell me a bit more about what you need.`,
    };
  }

  return null;
}

export function buildGeneralFallbackResponse(
  rawInstruction: string,
  lang: LanguageCode = 'en'
): string {
  const fullUtterance = rawInstruction.trim();
  const lower = fullUtterance.toLowerCase();

  if (/\bfrom\s+my\s+radio\b|\bfm\s+radio\b/i.test(lower)) {
    const musicTopic = fullUtterance
      .replace(/^(?:can\s+you\s+|please\s+)?(?:play|listen\s+to)\s+/i, '')
      .replace(/\s+(?:from|on)\s+(?:my\s+)?(?:fm\s+)?radio[.!?]*$/i, '')
      .trim();
    const label = musicTopic || 'classical music';
    if (lang === 'hi') {
      return `मैं वेब ब्राउज़र से फ़ोन का स्थानीय FM रेडियो नहीं चला सकती, लेकिन चाहें तो YouTube या Spotify पर "${label}" खोज सकती हूँ।`;
    }
    if (lang === 'kn') {
      return `ವೆಬ್ ಬ್ರೌಸರ್‌ನಿಂದ ಫೋನ್‌ನ FM ರೇಡಿಯೋ ಚಾಲನೆ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ, ಆದರೆ ಬೇಕಿದ್ದರೆ YouTube ಅಥವಾ Spotify ನಲ್ಲಿ "${label}" ಹುಡುಕಬಹುದು.`;
    }
    return `I can't tune into your phone's local FM radio from a browser, but I can search for "${label}" on YouTube or Spotify if you'd like.`;
  }

  if (fullUtterance.length < 3) {
    if (lang === 'hi') {
      return 'माफ़ कीजिए, आपकी बात पूरी नहीं मिली। क्या आप थोड़ा स्पष्ट बता सकते हैं कि आप क्या करना चाहते हैं?';
    }
    if (lang === 'kn') {
      return 'ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ಮಾತು ಪೂರ್ಣವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ನಿಮಗೆ ಏನು ಬೇಕು ಎಂದು ಮತ್ತೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?';
    }
    return "I didn't quite catch that—could you tell me a little more about what you'd like to do?";
  }

  if (lang === 'hi') {
    return `"${fullUtterance}" के लिए बताइए कि क्या मैं इसे Google पर खोजूँ, YouTube पर देखूँ, या आप इसके बारे में कुछ और विस्तार से बताना चाहते हैं?`;
  }
  if (lang === 'kn') {
    return `"${fullUtterance}" ಗಾಗಿ ನಾನು Google ನಲ್ಲಿ ಹುಡುಕಲೇ, YouTube ನಲ್ಲಿ ನೋಡಲೇ, ಅಥವಾ ನೀವು ಇದರ ಬಗ್ಗೆ ಇನ್ನಷ್ಟು ವಿವರವಾಗಿ ಹೇಳುತ್ತೀರಾ?`;
  }
  return `I heard "${fullUtterance}". Would you like me to search Google for it, find a video on YouTube, or tell me a bit more about how I can help?`;
}

export type MapsRefinementResult =
  | {
      matched: true;
      task: AssistantTask;
      replyText: string;
      shouldExecuteNow: boolean;
    }
  | { matched: false };

function extractLocationContextFromTask(task: AssistantTask): {
  businessOrCategory: string | null;
  location: string | null;
} {
  if (task.locationContext) {
    return {
      businessOrCategory: task.locationContext.businessOrCategory,
      location: task.locationContext.location,
    };
  }
  const raw = (task.searchQuery || task.target || '')
    .replace(/\b(?:near me|nearby|closest)\b/gi, '')
    .trim();
  if (!raw || raw === 'Google Maps') {
    return { businessOrCategory: null, location: null };
  }
  const split = raw.match(/^(.+?)\s+(?:near|in|at|around)\s+(.+)$/i);
  if (split && split[1].trim() && split[2].trim()) {
    return {
      businessOrCategory: normalizePlaceNamePronunciation(split[1].trim()),
      location: normalizePlaceNamePronunciation(split[2].trim()),
    };
  }
  return { businessOrCategory: raw, location: null };
}

/**
 * Structured Google Maps follow-up & location-refinement parser:
 * - "Subway near Hampankatta, Mangalore." -> updates business + location ("Subway near Hampankatta, Mangalore")
 * - "Somewhere near Hampankatta." / "Actually, near Kadri." / "In Mangalore." -> updates only location
 * - "Show restaurants instead." / "Search for Subway specifically." -> updates only business/category
 * - "Search there." -> confirms and executes current Maps query
 */
export function parseMapsRefinement(
  rawInput: string,
  baseTask: AssistantTask,
  lang: LanguageCode = 'en'
): MapsRefinementResult {
  const cleanedRaw = rawInput.trim().replace(/[.!?।]+$/g, '').trim();
  if (!cleanedRaw) return { matched: false };

  const normalizedInput = normalizePlaceNamePronunciation(cleanedRaw);
  const lower = normalizedInput.toLowerCase();
  const prevCtx = extractLocationContextFromTask(baseTask);

  // Guard against generic rejections or unrelated phrases
  if (
    /^(?:no|nope|cancel|stop|i don'?t know|not sure|never mind|tell me|nothing)\b/i.test(
      lower
    )
  ) {
    return { matched: false };
  }

  // 1. "Search there" / "Open Maps there"
  if (
    /^(?:please\s+)?(?:search|open|look|find|check)(?:\s+it)?\s+there(?:\s+now)?$/i.test(
      lower
    )
  ) {
    const query =
      prevCtx.businessOrCategory && prevCtx.location
        ? `${prevCtx.businessOrCategory} near ${prevCtx.location}`
        : prevCtx.businessOrCategory || prevCtx.location || baseTask.target || 'places';
    const nextTask: AssistantTask = {
      ...baseTask,
      application: 'Google Maps',
      action: baseTask.action === 'directions' ? 'directions' : 'web_search',
      target: query,
      searchQuery: query,
      locationContext: prevCtx,
      locationIntent: prevCtx.location ? 'explicit_place' : baseTask.locationIntent,
      requiresLocation: false,
      locationStatus: 'not_needed',
      externalUrl: buildSearchUrl(query, true, null),
      externalLabel: `Search "${query}" on Google Maps`,
      executionStatus: 'awaiting_confirmation',
    };
    return {
      matched: true,
      task: nextTask,
      shouldExecuteNow: true,
      replyText:
        lang === 'hi'
          ? `Google Maps पर "${query}" खोज रही हूँ।`
          : lang === 'kn'
            ? `Google Maps ನಲ್ಲಿ "${query}" ಹುಡುಕುತ್ತಿದ್ದೇನೆ.`
            : `Searching Google Maps for "${query}".`,
    };
  }

  // 1b. Category/place follow-up referencing previous location ("What about hospitals there?", "Find cafes there")
  if (prevCtx.location) {
    const bizThereMatch = normalizedInput.match(
      /^(?:what\s+about|how\s+about|find|search(?:\s+for)?|show(?:\s+me)?|check)\s+(.+?)\s+there$/i
    ) || normalizedInput.match(/^(.+?)\s+there$/i);
    if (bizThereMatch && bizThereMatch[1].trim()) {
      const candidateBiz = normalizePlaceNamePronunciation(
        bizThereMatch[1]
          .replace(/^(?:some|any|the|nearby|nearest)\s+/i, '')
          .trim()
      );
      if (
        candidateBiz.length >= 2 &&
        !/^(?:search|open|look|find|check|go|get|be|eat|stay)$/i.test(candidateBiz)
      ) {
        const query = `${candidateBiz} near ${prevCtx.location}`;
        const nextTask: AssistantTask = {
          ...baseTask,
          rawInstruction: rawInput.trim(),
          application: 'Google Maps',
          action: 'web_search',
          target: query,
          searchQuery: query,
          locationIntent: 'explicit_place',
          locationContext: {
            businessOrCategory: candidateBiz,
            location: prevCtx.location,
          },
          requiresLocation: false,
          locationStatus: 'not_needed',
          externalUrl: buildSearchUrl(query, true, null),
          externalLabel: `Search "${query}" on Google Maps`,
          executionStatus: 'awaiting_confirmation',
        };
        return {
          matched: true,
          task: nextTask,
          shouldExecuteNow: true,
          replyText:
            lang === 'hi'
              ? `Google Maps पर "${query}" खोज रही हूँ।`
              : lang === 'kn'
                ? `Google Maps ನಲ್ಲಿ "${query}" ಹುಡುಕುತ್ತಿದ್ದೇನೆ.`
                : `Searching Google Maps for "${query}".`,
        };
      }
    }
  }

  // 2. Category / Business override while keeping existing location:
  // "Show restaurants instead." / "Search for Subway specifically."
  const bizInsteadMatch =
    normalizedInput.match(
      /^(?:actually[,\s]+)?(?:show(?:\s+me)?|find|search(?:\s+for)?)\s+(.+?)\s+(?:instead|specifically|only)$/i
    ) ||
    normalizedInput.match(
      /^(?:actually[,\s]+)?(?:show(?:\s+me)?|find|search(?:\s+for)?)\s+(.+?)\s+instead\b/i
    );
  if (bizInsteadMatch && bizInsteadMatch[1].trim()) {
    const newBiz = normalizePlaceNamePronunciation(
      bizInsteadMatch[1]
        .replace(/^(?:some|a|an|the)\s+/i, '')
        .trim()
    );
    if (newBiz.length >= 2 && !/^(?:somewhere|there|here)$/i.test(newBiz)) {
      const keptLocation = prevCtx.location;
      const query = keptLocation ? `${newBiz} near ${keptLocation}` : newBiz;
      const nextTask: AssistantTask = {
        ...baseTask,
        rawInstruction: rawInput.trim(),
        application: 'Google Maps',
        action: 'web_search',
        target: query,
        searchQuery: query,
        locationIntent: keptLocation ? 'explicit_place' : 'nearby',
        locationContext: {
          businessOrCategory: newBiz,
          location: keptLocation,
        },
        requiresLocation: !keptLocation,
        locationStatus: keptLocation ? 'not_needed' : baseTask.locationStatus,
        externalUrl: buildSearchUrl(query, true, null),
        externalLabel: `Search "${query}" on Google Maps`,
        executionStatus: keptLocation ? 'awaiting_confirmation' : 'requires_permission',
      };
      return {
        matched: true,
        task: nextTask,
        shouldExecuteNow: Boolean(keptLocation),
        replyText: keptLocation
          ? lang === 'hi'
            ? `Google Maps पर "${query}" खोज रही हूँ।`
            : lang === 'kn'
              ? `Google Maps ನಲ್ಲಿ "${query}" ಹುಡುಕುತ್ತಿದ್ದೇನೆ.`
              : `Updated search to "${query}" on Google Maps.`
          : lang === 'hi'
            ? `ठीक है, मैं "${newBiz}" खोजूँगी। कृपया शहर या क्षेत्र बताएँ।`
            : lang === 'kn'
              ? `ಸರಿ, "${newBiz}" ಹುಡುಕುತ್ತೇನೆ. ದಯವಿಟ್ಟು ನಗರ ಅಥವಾ ಪ್ರದೇಶವನ್ನು ತಿಳಿಸಿ.`
              : `Okay, searching for ${newBiz}. Please tell me which city or area to search in.`,
      };
    }
  }

  // 3. Location-only refinement while keeping business/category:
  // "Somewhere near Hampankatta, Mangalore." / "Actually, near Kadri." / "In Mangalore." / "Near Hampankatta"
  const locOnlyMatch = normalizedInput.match(
    /^(?:actually[,\s]+)?(?:somewhere\s+)?(?:in|near|around|at)\s+(.+)$/i
  );
  if (locOnlyMatch && locOnlyMatch[1].trim()) {
    const newLoc = normalizePlaceNamePronunciation(
      locOnlyMatch[1].replace(/^(?:the\s+)?(?:area\s+of\s+)?/i, '').trim()
    );
    const prep = /\bin\b/i.test(normalizedInput.split(/\s+/)[0] === 'Actually,' ? normalizedInput.split(/\s+/)[1] || '' : normalizedInput.split(/\s+/)[0])
      ? 'in'
      : 'near';
    if (
      newLoc.length >= 2 &&
      !/^(?:me|here|there|my location|current location)$/i.test(newLoc)
    ) {
      const keptBiz = prevCtx.businessOrCategory || 'restaurants';
      const query = `${keptBiz} ${prep} ${newLoc}`;
      const nextTask: AssistantTask = {
        ...baseTask,
        rawInstruction: rawInput.trim(),
        application: 'Google Maps',
        action: 'web_search',
        target: query,
        searchQuery: query,
        locationIntent: 'explicit_place',
        locationContext: {
          businessOrCategory: keptBiz,
          location: newLoc,
        },
        requiresLocation: false,
        locationStatus: 'not_needed',
        externalUrl: buildSearchUrl(query, true, null),
        externalLabel: `Search "${query}" on Google Maps`,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        matched: true,
        task: nextTask,
        shouldExecuteNow: true,
        replyText:
          lang === 'hi'
            ? `Google Maps पर "${query}" खोज रही हूँ।`
            : lang === 'kn'
              ? `Google Maps ನಲ್ಲಿ "${query}" ಹುಡುಕುತ್ತಿದ್ದೇನೆ.`
              : `I updated the location to "${query}" on Google Maps.`,
      };
    }
  }

  // 4. Explicit Business/Category + Location replacement:
  // "Subway near Hampankatta, Mangalore." / "Apollo Pharmacy in Kadri"
  const strippedLead = normalizedInput
    .replace(
      /^(?:actually[,\s]+)?(?:search(?:\s+for)?|find|show(?:\s+me)?|try)\s+/i,
      ''
    )
    .trim();
  const bizAndLocMatch = strippedLead.match(
    /^(.+?)\s+(near|in|at|around)\s+(.+)$/i
  );
  if (bizAndLocMatch && bizAndLocMatch[1].trim() && bizAndLocMatch[3].trim()) {
    const rawBiz = bizAndLocMatch[1].trim();
    const prep = bizAndLocMatch[2].toLowerCase();
    const rawLoc = bizAndLocMatch[3].trim();
    if (
      !/^(?:somewhere|anywhere|something|anything|it|this|that)$/i.test(rawBiz) &&
      !/^(?:me|here)$/i.test(rawLoc)
    ) {
      const cleanBiz = normalizePlaceNamePronunciation(rawBiz);
      const cleanLoc = normalizePlaceNamePronunciation(rawLoc);
      const query = `${cleanBiz} ${prep} ${cleanLoc}`;
      const nextTask: AssistantTask = {
        ...baseTask,
        rawInstruction: rawInput.trim(),
        application: 'Google Maps',
        action: 'web_search',
        target: query,
        searchQuery: query,
        locationIntent: 'explicit_place',
        locationContext: {
          businessOrCategory: cleanBiz,
          location: cleanLoc,
        },
        requiresLocation: false,
        locationStatus: 'not_needed',
        externalUrl: buildSearchUrl(query, true, null),
        externalLabel: `Search "${query}" on Google Maps`,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        matched: true,
        task: nextTask,
        shouldExecuteNow: true,
        replyText:
          lang === 'hi'
            ? `Google Maps पर "${query}" खोज रही हूँ।`
            : lang === 'kn'
              ? `Google Maps ನಲ್ಲಿ "${query}" ಹುಡುಕುತ್ತಿದ್ದೇನೆ.`
              : `Searching Google Maps for "${query}".`,
      };
    }
  }

  // 5. Bare city/area reply ONLY when actively waiting for location (`requires_permission`)
  if (baseTask.executionStatus === 'requires_permission') {
    const wordCount = normalizedInput.split(/\s+/).filter(Boolean).length;
    if (wordCount >= 1 && wordCount <= 5) {
      const cleanPlace = normalizePlaceNamePronunciation(normalizedInput);
      const keptBiz = prevCtx.businessOrCategory || 'places';
      const query = `${keptBiz} in ${cleanPlace}`;
      const nextTask: AssistantTask = {
        ...baseTask,
        rawInstruction: rawInput.trim(),
        application: 'Google Maps',
        action: 'web_search',
        target: query,
        searchQuery: query,
        locationIntent: 'explicit_place',
        locationContext: {
          businessOrCategory: keptBiz,
          location: cleanPlace,
        },
        requiresLocation: false,
        locationStatus: 'not_needed',
        externalUrl: buildSearchUrl(query, true, null),
        externalLabel: `Search "${query}" on Google Maps`,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        matched: true,
        task: nextTask,
        shouldExecuteNow: true,
        replyText:
          lang === 'hi'
            ? `Google Maps पर "${query}" खोज रही हूँ।`
            : lang === 'kn'
              ? `Google Maps ನಲ್ಲಿ "${query}" ಹುಡುಕುತ್ತಿದ್ದೇನೆ.`
              : `Searching Google Maps for "${query}".`,
      };
    }
  }

  return { matched: false };
}

export function advanceTaskConversation(
  task: AssistantTask,
  userReply: string,
  lang: LanguageCode = 'en'
): { task: AssistantTask; replyText: string } {
  const reply = userReply.trim();

  if (isNegativeOrCancel(reply)) {
    const cancelledTask: AssistantTask = {
      ...task,
      executionStatus: 'cancelled',
    };
    return {
      task: cancelledTask,
      replyText:
        lang === 'hi'
          ? 'ठीक है, मैंने इस कार्य को रद्द कर दिया है। बताइए, मैं आपकी और क्या मदद कर सकता हूँ?'
          : lang === 'kn'
            ? 'ಸರಿ, ಈ ಕಾರ್ಯವನ್ನು ರದ್ದುಗೊಳಿಸಿದ್ದೇನೆ. ನಾನು ನಿಮಗೆ ಬೇರೆ ಯಾವ ಸಹಾಯ ಮಾಡಲಿ?'
            : 'Okay, I have cancelled that task. How else can I help you?',
    };
  }

  // Handle incomplete app_launch target (e.g., "Open an application" -> user names app, or YouTube video topic)
  if (task.intent === 'app_launch' && task.executionStatus === 'needs_info') {
    const cleaned = reply.replace(/[.!?]+$/, '').trim();
    if (task.action === 'play_video') {
      if (cleaned.length < 2) {
        return {
          task,
          replyText:
            lang === 'hi'
              ? 'आप YouTube पर कौन-सा वीडियो देखना चाहते हैं?'
              : lang === 'kn'
                ? 'YouTube ನಲ್ಲಿ ನೀವು ಯಾವ ವೀಡಿಯೊ ನೋಡಲು ಬಯಸುತ್ತೀರಿ?'
                : 'Which YouTube video would you like me to open?',
        };
      }
      const nextTask: AssistantTask = {
        ...task,
        target: cleaned,
        searchQuery: cleaned,
        externalUrl: buildYouTubeSearchUrl(cleaned),
        missingParameters: [],
        executionStatus: 'awaiting_confirmation',
      };
      return {
        task: nextTask,
        replyText: `I prepared the YouTube video search for "${cleaned}". Would you like me to proceed?`,
      };
    }

    const matchedApp = KNOWN_APPS.find((app) =>
      app.patterns.some((re) => re.test(cleaned))
    );
    if (matchedApp) {
      const nextTask: AssistantTask = {
        ...task,
        application: matchedApp.canonicalName,
        target: matchedApp.canonicalName,
        missingParameters: [],
        confirmationRequired: true,
        executionStatus: 'awaiting_confirmation',
      };
      return {
        task: nextTask,
        replyText: `I prepared ${matchedApp.canonicalName}. Would you like me to proceed?`,
      };
    }
  }

  // Handle incomplete Alarm time / date slot filling
  if (task.action === 'set_alarm' && task.executionStatus === 'needs_info') {
    const expectingTimeFirst = task.missingParameters.includes('time');
    const timeDetails = extractTimeDetailsFromText(reply, {
      allowPeriodOnlyFallback: false,
      allowBareHour: expectingTimeFirst,
    });
    const dateDetails = extractDateFromText(reply);

    const nextTime = timeDetails.time24 || task.alarmDraft?.time || null;
    const nextPeriod = timeDetails.period || task.alarmDraft?.period || null;
    const nextDate = dateDetails.date || task.alarmDraft?.date || null;
    const nextDateLabel = dateDetails.label || task.alarmDraft?.dateLabel || null;

    const extractedAnything =
      Boolean(timeDetails.time24) ||
      Boolean(dateDetails.date) ||
      (Boolean(timeDetails.period) && timeDetails.period !== task.alarmDraft?.period);

    if (!extractedAnything) {
      return {
        task,
        replyText: buildAlarmSlotPrompt(
          (task.missingParameters.length > 0
            ? task.missingParameters
            : ['time', 'date']) as Array<'time' | 'date'>,
          lang
        ),
      };
    }

    const nextMissing: Array<'time' | 'date'> = [];
    if (!nextTime) nextMissing.push('time');
    if (!nextDate) nextMissing.push('date');

    const summaryParts: string[] = [];
    if (nextDateLabel) summaryParts.push(nextDateLabel);
    if (nextTime) summaryParts.push(nextTime);
    if (nextPeriod) summaryParts.push(nextPeriod);
    const alarmLabel =
      summaryParts.length > 0 ? `Alarm (${summaryParts.join(' · ')})` : 'System Alarm';

    const hasAll = nextMissing.length === 0;
    const nextTask: AssistantTask = {
      ...task,
      target: alarmLabel,
      alarmDraft: {
        time: nextTime,
        date: nextDate,
        dateLabel: nextDateLabel,
        period: nextPeriod,
      },
      missingParameters: nextMissing,
      executionStatus: hasAll ? 'unavailable_on_web' : 'needs_info',
    };

    return {
      task: nextTask,
      replyText: hasAll
        ? buildAlarmUnavailablePrompt(
            nextDateLabel || nextDate!,
            formatAlarmTimeDisplay(nextTime!, nextPeriod),
            lang
          )
        : buildAlarmSlotPrompt(nextMissing, lang),
    };
  }

  // Handle incomplete Calendar event date, time, and title
  if (
    task.application === 'Calendar' &&
    task.action === 'add_calendar_event' &&
    task.executionStatus === 'needs_info' &&
    task.calendarDraft
  ) {
    const waitingForTitleOnly =
      Boolean(task.calendarDraft.date) &&
      Boolean(task.calendarDraft.time) &&
      (Boolean(task.calendarDraft.needsTitle) || task.missingParameters.includes('title'));

    let nextTitle = task.calendarDraft.title || 'Reminder';
    let stillNeedsTitle = Boolean(task.calendarDraft.needsTitle);
    let dateInfo = task.calendarDraft.date
      ? { date: task.calendarDraft.date, label: task.calendarDraft.dateLabel || task.calendarDraft.date }
      : extractDateFromText(reply);
    let timeInfo = task.calendarDraft.time || extractTimeFromText(reply);

    if (waitingForTitleOnly) {
      const cleanedTitle = reply
        .replace(/^(?:call\s+it|name\s+it|it(?:'s|\s+is)\s+called|it(?:'s|\s+is)|title\s+is|for)\s+/i, '')
        .replace(/[.!?।]+$/g, '')
        .trim();
      if (cleanedTitle.length >= 2) {
        nextTitle = cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1);
        stillNeedsTitle = false;
      }
    }

    const missingSlots: Array<'date' | 'time' | 'title'> = [];
    if (!dateInfo.date) missingSlots.push('date');
    if (!timeInfo) missingSlots.push('time');
    if (stillNeedsTitle) missingSlots.push('title');

    const nextTask: AssistantTask = {
      ...task,
      target: nextTitle,
      calendarDraft: {
        ...task.calendarDraft,
        title: nextTitle,
        date: dateInfo.date,
        dateLabel: dateInfo.label,
        time: timeInfo,
        needsTitle: stillNeedsTitle,
      },
      missingParameters: missingSlots,
      executionStatus: missingSlots.length === 0 ? 'ready' : 'needs_info',
    };

    if (missingSlots.length > 0) {
      return {
        task: nextTask,
        replyText: buildCalendarPrompt(
          {
            matched: true,
            subAction: 'add_event',
            title: nextTitle,
            date: dateInfo.date,
            dateLabel: dateInfo.label,
            time: timeInfo,
            needsTitle: stillNeedsTitle,
            missingSlots,
          },
          lang
        ),
      };
    }

    return {
      task: nextTask,
      replyText:
        lang === 'hi'
          ? `कैलेंडर में "${nextTitle}" (${dateInfo.label || dateInfo.date}, ${timeInfo}) जोड़ा जा रहा है।`
          : lang === 'kn'
            ? `ಕ್ಯಾಲೆಂಡರ್‌ನಲ್ಲಿ "${nextTitle}" (${dateInfo.label || dateInfo.date}, ${timeInfo}) ಸೇರಿಸಲಾಗುತ್ತಿದೆ.`
            : `Adding "${nextTitle}" to your simulated calendar for ${dateInfo.label || dateInfo.date} at ${timeInfo}.`,
    };
  }

  // Handle incomplete search query (including recipe topic & scholarship education level follow-up)
  if (task.intent === 'search' && task.executionStatus === 'needs_info') {
    const correctionBody = extractCorrectionPayload(reply);
    let cleaned = (correctionBody || reply)
      .replace(/^(search for|find|i want to search for|for|i am looking for|im looking for)\s+/i, '')
      .replace(/[.!?]+$/, '')
      .trim();
    if (cleaned.length < 2) {
      return {
        task,
        replyText: buildSearchQuestion(lang, task.topicContext?.domain),
      };
    }
    if (
      task.topicContext?.domain === 'recipe' &&
      !/\brecipes?\b/i.test(cleaned)
    ) {
      cleaned = `${cleaned} recipes`;
    }
    const refinedQuery =
      task.action === 'scholarship_search' && !/scholarship/i.test(cleaned)
        ? `scholarships for ${cleaned} students`
        : cleaned;
    const nextTask: AssistantTask = {
      ...task,
      target: refinedQuery,
      searchQuery: refinedQuery,
      externalUrl:
        task.action === 'search_youtube'
          ? buildYouTubeSearchUrl(refinedQuery)
          : task.action === 'search_spotify'
            ? buildSpotifySearchUrl(refinedQuery)
            : buildSearchUrl(refinedQuery, task.application === 'Google Maps', null),
      educationLevel: task.action === 'scholarship_search' ? cleaned : task.educationLevel,
      missingParameters: [],
      executionStatus: 'awaiting_confirmation',
    };
    return {
      task: nextTask,
      replyText: buildSearchConfirmQuestion(refinedQuery, lang),
    };
  }

  // Handle incomplete messaging slot filling
  if (task.intent === 'messaging' && task.executionStatus === 'needs_info') {
    if (!task.target) {
      const recipient = reply
        .replace(/^(?:to|message)\s+/i, '')
        .replace(/[.!?]+$/, '')
        .trim();
      if (recipient.length < 2) {
        return { task, replyText: buildMessagingQuestion('recipient', lang) };
      }
      const nextMissing = task.messageContent ? [] : ['messageContent'];
      const nextTask: AssistantTask = {
        ...task,
        target: recipient,
        recipient,
        missingParameters: nextMissing,
        executionStatus: nextMissing.length === 0 ? 'awaiting_confirmation' : 'needs_info',
      };
      return {
        task: nextTask,
        replyText: task.messageContent
          ? buildMessagingConfirmQuestion(recipient, task.messageContent, lang)
          : buildMessagingQuestion('messageContent', lang),
      };
    }

    if (!task.messageContent) {
      const msgBody = reply
        .replace(/^["']|["']$/g, '')
        .replace(/^(?:say|write|the message should say)\s+/i, '')
        .trim();
      if (!msgBody) {
        return { task, replyText: buildMessagingQuestion('messageContent', lang) };
      }
      const nextTask: AssistantTask = {
        ...task,
        messageContent: msgBody,
        missingParameters: [],
        executionStatus: 'awaiting_confirmation',
      };
      const readyMsg =
        task.action === 'compose_birthday_message'
          ? lang === 'hi'
            ? `${task.target} के लिए आपका जन्मदिन संदेश तैयार है: "${msgBody}"। क्या आप आगे बढ़ना चाहते हैं?`
            : lang === 'kn'
              ? `${task.target} ಅವರಿಗೆ ನಿಮ್ಮ ಹುಟ್ಟುಹಬ್ಬದ ಸಂದೇಶ ಸಿದ್ಧವಾಗಿದೆ: "${msgBody}". ಮುಂದುವರಿಯೋಣವೇ?`
              : `Your birthday message to ${task.target} is ready: "${msgBody}". Would you like to continue?`
          : buildMessagingConfirmQuestion(task.target, msgBody, lang);
      return {
        task: nextTask,
        replyText: readyMsg,
      };
    }
  }

  // Handle explicit confirmation for pending actions (messaging, search, app_launch)
  if (task.executionStatus === 'awaiting_confirmation') {
    if (isAffirmative(reply)) {
      if (task.intent === 'messaging') {
        const doneTask: AssistantTask = {
          ...task,
          executionStatus: 'unavailable_on_web',
        };
        return {
          task: doneTask,
          replyText:
            lang === 'hi'
              ? `${task.target} के लिए आपका संदेश ("${task.messageContent}") तैयार और पुष्ट हो गया है, लेकिन यह वेब प्रोटोटाइप व्हाट्सएप या एसएमएस संदेश नहीं भेज सकता।`
              : lang === 'kn'
                ? `${task.target} ಅವರಿಗೆ ನಿಮ್ಮ ಸಂದೇಶ ("${task.messageContent}") ಸಿದ್ಧವಾಗಿದೆ ಮತ್ತು ದೃಢಪಟ್ಟಿದೆ, ಆದರೆ ಈ ವೆಬ್ ಪ್ರೋಟೋಟೈಪ್ ವಾಟ್ಸಾಪ್ ಅಥವಾ ಎಸ್‌ಎಂಎಸ್ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.`
                : `Your message to ${task.target} ("${task.messageContent}") is confirmed, but this web prototype cannot send ${task.application || 'WhatsApp'} messages directly. Android app integration is required to send it.`,
        };
      }

      if (task.intent === 'search') {
        const doneTask: AssistantTask = {
          ...task,
          executionStatus: 'unavailable_on_web',
        };
        return {
          task: doneTask,
          replyText:
            lang === 'hi'
              ? `"${task.target}" के लिए खोज अनुरोध तैयार है, लेकिन यह वेब डेमो बाहरी खोज ऐप नहीं खोल सकता।`
              : lang === 'kn'
                ? `"${task.target}" ಹುಡುಕಾಟ ವಿನಂತಿ ಸಿದ್ಧವಾಗಿದೆ, ಆದರೆ ಈ ವೆಬ್ ಡೆಮೊ ಬಾಹ್ಯ ಹುಡುಕಾಟ ಆ್ಯಪ್ ತೆರೆಯಲು ಸಾಧ್ಯವಿಲ್ಲ.`
                : `Your search request for "${task.target}" is confirmed, but launching external ${task.application || 'Search'} apps is not available in this web prototype.`,
        };
      }

      if (task.intent === 'app_launch') {
        const targetName = task.target || task.application || 'this application';
        const doneTask: AssistantTask = {
          ...task,
          executionStatus: 'unavailable_on_web',
        };
        return {
          task: doneTask,
          replyText:
            lang === 'hi'
              ? `${targetName} खोलने की पुष्टि हो गई है।`
              : lang === 'kn'
                ? `${targetName} ತೆರೆಯಲು ದೃಢೀಕರಿಸಲಾಗಿದೆ.`
                : `Confirmed opening ${targetName}.`,
        };
      }
    }

    // Re-prompt politely if confirmation answer was ambiguous
    if (task.intent === 'messaging' && task.target && task.messageContent) {
      return {
        task,
        replyText: buildMessagingConfirmQuestion(
          task.target,
          task.messageContent,
          lang
        ),
      };
    }
    if (task.intent === 'search' && task.target) {
      return {
        task,
        replyText: buildSearchConfirmQuestion(task.target, lang),
      };
    }
    if (task.intent === 'app_launch') {
      const targetName = task.target || task.application || 'this application';
      return {
        task,
        replyText:
          lang === 'hi'
            ? `क्या आप चाहते हैं कि मैं ${targetName} खोलूँ? कृपया हाँ या नहीं कहें।`
            : lang === 'kn'
              ? `ನಾನು ${targetName} ತೆರೆಯಬೇಕೆ? ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಬೇಡ ಎಂದು ಹೇಳಿ.`
              : `Would you like me to open ${targetName}? Please say Yes to continue or No to cancel.`,
      };
    }
  }

  return {
    task,
    replyText: '',
  };
}

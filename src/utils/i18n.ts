import type { UILanguage } from '../types/chat';

export interface SuggestedPromptItem {
  title: string;
  subtitle: string;
  prompt: string;
  useWebSearch?: boolean;
}

export interface UIStrings {
  appName: string;
  newChat: string;
  searchChats: string;
  noChatsFound: string;
  noChatsYet: string;
  today: string;
  yesterday: string;
  previous7Days: string;
  earlier: string;
  rename: string;
  delete: string;
  save: string;
  cancel: string;
  lightMode: string;
  darkMode: string;
  languageLabel: string;
  signIn: string;
  signOut: string;
  guestMode: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  inputPlaceholder: string;
  webSearch: string;
  webSearchActive: string;
  attachFile: string;
  voiceInput: string;
  stopListening: string;
  voiceCall: string;
  send: string;
  stopGenerating: string;
  copy: string;
  copied: string;
  readAloud: string;
  stopReading: string;
  regenerate: string;
  edit: string;
  saveAndResend: string;
  sources: string;
  thinking: string;
  retry: string;
  voiceCallTitle: string;
  voiceListening: string;
  voiceThinking: string;
  voiceSpeaking: string;
  voiceMuted: string;
  voiceReady: string;
  mute: string;
  unmute: string;
  endCall: string;
  voiceUnsupported: string;
  voiceTypeFallbackPlaceholder: string;
  authSignInTitle: string;
  authCreateTitle: string;
  authEmailLabel: string;
  authPasswordLabel: string;
  authNameLabel: string;
  authSubmitSignIn: string;
  authSubmitCreate: string;
  authSwitchToCreate: string;
  authSwitchToSignIn: string;
  authContinueWithGoogle: string;
  authGoogleNotConfigured: string;
  suggestedPrompts: SuggestedPromptItem[];
}

export const UI_STRINGS: Record<UILanguage, UIStrings> = {
  en: {
    appName: 'Zahir Ka AI',
    newChat: 'New chat',
    searchChats: 'Search chats...',
    noChatsFound: 'No matching conversations.',
    noChatsYet: 'Start a conversation and your chats will appear here.',
    today: 'Today',
    yesterday: 'Yesterday',
    previous7Days: 'Previous 7 days',
    earlier: 'Earlier',
    rename: 'Rename',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    lightMode: 'Light mode',
    darkMode: 'Dark mode',
    languageLabel: 'Language',
    signIn: 'Sign in',
    signOut: 'Sign out',
    guestMode: 'Guest workspace',
    welcomeTitle: 'How can I help you today?',
    welcomeSubtitle: 'Ask a question, upload an image or PDF, search the web, or start a hands-free voice call.',
    inputPlaceholder: 'Message Zahir Ka AI... (Shift+Enter for new line)',
    webSearch: 'Web Search',
    webSearchActive: 'Web Search On',
    attachFile: 'Attach image or document',
    voiceInput: 'Speak to type',
    stopListening: 'Stop microphone',
    voiceCall: 'Voice call',
    send: 'Send message',
    stopGenerating: 'Stop generating',
    copy: 'Copy',
    copied: 'Copied',
    readAloud: 'Read aloud',
    stopReading: 'Stop reading',
    regenerate: 'Regenerate',
    edit: 'Edit',
    saveAndResend: 'Save & resend',
    sources: 'Sources',
    thinking: 'Thinking...',
    retry: 'Retry',
    voiceCallTitle: 'Live Voice Call',
    voiceListening: 'Listening...',
    voiceThinking: 'Thinking...',
    voiceSpeaking: 'Speaking...',
    voiceMuted: 'Microphone muted',
    voiceReady: 'Ready to listen',
    mute: 'Mute',
    unmute: 'Unmute',
    endCall: 'End call',
    voiceUnsupported: 'Speech recognition is unavailable in this browser. Type below to talk in voice mode.',
    voiceTypeFallbackPlaceholder: 'Type a message to speak with Zahir Ka AI...',
    authSignInTitle: 'Sign in to Zahir Ka AI',
    authCreateTitle: 'Create your account',
    authEmailLabel: 'Email address',
    authPasswordLabel: 'Password',
    authNameLabel: 'Full name',
    authSubmitSignIn: 'Sign in',
    authSubmitCreate: 'Create account',
    authSwitchToCreate: "Don't have an account? Create one",
    authSwitchToSignIn: 'Already have an account? Sign in',
    authContinueWithGoogle: 'Continue with Google',
    authGoogleNotConfigured: 'Google Sign-In requires GOOGLE_CLIENT_ID in server environment variables.',
    suggestedPrompts: [
      {
        title: 'Explain a complex topic',
        subtitle: 'Clear breakdown with real-world examples',
        prompt: 'Explain how transformers work in modern AI using a clear everyday analogy.',
      },
      {
        title: 'Search current news',
        subtitle: 'Live web answers with citations',
        prompt: 'What are the most important technology and AI announcements this week?',
        useWebSearch: true,
      },
      {
        title: 'Write & debug code',
        subtitle: 'Clean TypeScript, Python, or SQL',
        prompt: 'Write a clean React custom hook for debounced search with TypeScript and explain how it avoids stale closures.',
      },
      {
        title: 'Help in Hindi or Hinglish',
        subtitle: 'Natural multilingual conversation',
        prompt: 'Mujhe ek productive morning routine suggest karo jo 45 minutes mein complete ho sake.',
      },
    ],
  },
  hi: {
    appName: 'ज़हीर का AI',
    newChat: 'नई चैट',
    searchChats: 'चैट खोजें...',
    noChatsFound: 'कोई मिलती-जुलती चैट नहीं मिली।',
    noChatsYet: 'नई बातचीत शुरू करें और आपकी चैट यहाँ दिखाई देंगी।',
    today: 'आज',
    yesterday: 'कल',
    previous7Days: 'पिछले 7 दिन',
    earlier: 'पहले की चैट',
    rename: 'नाम बदलें',
    delete: 'हटाएँ',
    save: 'सहेजें',
    cancel: 'रद्द करें',
    lightMode: 'लाइट मोड',
    darkMode: 'डार्क मोड',
    languageLabel: 'भाषा',
    signIn: 'साइन इन करें',
    signOut: 'साइन आउट',
    guestMode: 'गेस्ट मोड',
    welcomeTitle: 'आज मैं आपकी क्या मदद कर सकता हूँ?',
    welcomeSubtitle: 'कोई भी सवाल पूछें, इमेज या PDF अपलोड करें, वेब सर्च करें, या वॉइस कॉल शुरू करें।',
    inputPlaceholder: 'संदेश लिखें... (नई लाइन के लिए Shift+Enter)',
    webSearch: 'वेब सर्च',
    webSearchActive: 'वेब सर्च चालू',
    attachFile: 'फ़ाइल या इमेज जोड़ें',
    voiceInput: 'बोलकर लिखें',
    stopListening: 'माइक बंद करें',
    voiceCall: 'वॉइस कॉल',
    send: 'भेजें',
    stopGenerating: 'रोकें',
    copy: 'कॉपी करें',
    copied: 'कॉपी हो गया',
    readAloud: 'सुनें',
    stopReading: 'बोलना रोकें',
    regenerate: 'फिर से लिखें',
    edit: 'संपादित करें',
    saveAndResend: 'सहेजें और भेजें',
    sources: 'स्रोत',
    thinking: 'सोच रहा हूँ...',
    retry: 'पुनः प्रयास करें',
    voiceCallTitle: 'लाइव वॉइस कॉल',
    voiceListening: 'सुन रहा हूँ...',
    voiceThinking: 'सोच रहा हूँ...',
    voiceSpeaking: 'बोल रहा हूँ...',
    voiceMuted: 'माइक म्यूट है',
    voiceReady: 'सुनने के लिए तैयार',
    mute: 'म्यूट',
    unmute: 'अनम्यूट',
    endCall: 'कॉल समाप्त करें',
    voiceUnsupported: 'इस ब्राउज़र में स्पीच रिकग्निशन उपलब्ध नहीं है। वॉइस मोड में बात करने के लिए नीचे लिखें।',
    voiceTypeFallbackPlaceholder: 'वॉइस कॉल में संदेश लिखें...',
    authSignInTitle: 'ज़हीर का AI में साइन इन करें',
    authCreateTitle: 'नया खाता बनाएँ',
    authEmailLabel: 'ईमेल पता',
    authPasswordLabel: 'पासवर्ड',
    authNameLabel: 'पूरा नाम',
    authSubmitSignIn: 'साइन इन करें',
    authSubmitCreate: 'खाता बनाएँ',
    authSwitchToCreate: 'खाता नहीं है? नया बनाएँ',
    authSwitchToSignIn: 'पहले से खाता है? साइन इन करें',
    authContinueWithGoogle: 'Google से जारी रखें',
    authGoogleNotConfigured: 'Google साइन-इन के लिए सर्वर पर GOOGLE_CLIENT_ID सेट होना आवश्यक है।',
    suggestedPrompts: [
      {
        title: 'कठिन विषय सरल भाषा में',
        subtitle: 'उदाहरण के साथ स्पष्ट समझ',
        prompt: 'कृत्रिम बुद्धिमत्ता (AI) कैसे काम करती है, इसे सरल हिंदी में उदाहरण के साथ समझाइए।',
      },
      {
        title: 'ताज़ा जानकारी खोजें',
        subtitle: 'लाइव वेब सर्च और स्रोतों के साथ',
        prompt: 'इस सप्ताह की प्रमुख तकनीकी और विज्ञान की खबरें क्या हैं?',
        useWebSearch: true,
      },
      {
        title: 'कोड लिखें और सुधारें',
        subtitle: 'React, Python या SQL सहायता',
        prompt: 'एक साफ Python फ़ंक्शन लिखें जो JSON डेटा को वैलिडेट और फ़ॉर्मेट करे।',
      },
      {
        title: 'दैनिक योजना बनाएँ',
        subtitle: 'संतुलित और व्यावहारिक सुझाव',
        prompt: 'सुबह के समय 45 मिनट की एक प्रभावी दिनचर्या सुझाएँ।',
      },
    ],
  },
  hinglish: {
    appName: 'Zahir Ka AI',
    newChat: 'Nayi chat',
    searchChats: 'Chats search karein...',
    noChatsFound: 'Koi matching chat nahi mili.',
    noChatsYet: 'Nayi baat shuru karein, aapki chats yahan dikhengi.',
    today: 'Aaj',
    yesterday: 'Kal',
    previous7Days: 'Pichle 7 din',
    earlier: 'Purani chats',
    rename: 'Rename',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    lightMode: 'Light mode',
    darkMode: 'Dark mode',
    languageLabel: 'Bhasha',
    signIn: 'Sign in',
    signOut: 'Sign out',
    guestMode: 'Guest workspace',
    welcomeTitle: 'Aaj main aapki kya madad kar sakta hoon?',
    welcomeSubtitle: 'Koi bhi sawaal poochein, image ya PDF upload karein, web search karein, ya voice call shuru karein.',
    inputPlaceholder: 'Apna message likhein... (Shift+Enter se new line)',
    webSearch: 'Web Search',
    webSearchActive: 'Web Search On',
    attachFile: 'Image ya document attach karein',
    voiceInput: 'Bolkar likhein',
    stopListening: 'Mic band karein',
    voiceCall: 'Voice call',
    send: 'Bhejein',
    stopGenerating: 'Rokein',
    copy: 'Copy',
    copied: 'Copied',
    readAloud: 'Sunein',
    stopReading: 'Band karein',
    regenerate: 'Dobara likhein',
    edit: 'Edit',
    saveAndResend: 'Save & resend',
    sources: 'Sources',
    thinking: 'Soch raha hoon...',
    retry: 'Phir try karein',
    voiceCallTitle: 'Live Voice Call',
    voiceListening: 'Sun raha hoon...',
    voiceThinking: 'Soch raha hoon...',
    voiceSpeaking: 'Bol raha hoon...',
    voiceMuted: 'Mic muted hai',
    voiceReady: 'Sunne ke liye ready',
    mute: 'Mute',
    unmute: 'Unmute',
    endCall: 'Call end karein',
    voiceUnsupported: 'Is browser mein speech recognition available nahi hai. Neeche type karke baat karein.',
    voiceTypeFallbackPlaceholder: 'Voice mode mein message likhein...',
    authSignInTitle: 'Zahir Ka AI mein sign in karein',
    authCreateTitle: 'Naya account banayein',
    authEmailLabel: 'Email address',
    authPasswordLabel: 'Password',
    authNameLabel: 'Poora naam',
    authSubmitSignIn: 'Sign in',
    authSubmitCreate: 'Account banayein',
    authSwitchToCreate: 'Account nahi hai? Naya banayein',
    authSwitchToSignIn: 'Pehle se account hai? Sign in karein',
    authContinueWithGoogle: 'Google se continue karein',
    authGoogleNotConfigured: 'Google Sign-In ke liye server par GOOGLE_CLIENT_ID set karna zaroori hai.',
    suggestedPrompts: [
      {
        title: 'Complex topic simple mein',
        subtitle: 'Real-life example ke saath',
        prompt: 'Machine Learning aur Deep Learning mein kya difference hai? Simple Hinglish mein example ke saath samjhao.',
      },
      {
        title: 'Latest news search karein',
        subtitle: 'Live web search + sources',
        prompt: 'Is hafte ki sabse badi tech aur AI news kya hain?',
        useWebSearch: true,
      },
      {
        title: 'Code likhein ya debug karein',
        subtitle: 'React, Node.js ya Python',
        prompt: 'Node.js Express mein ek clean rate limiter middleware kaise lagate hain? Code ke saath batao.',
      },
      {
        title: 'Morning routine plan',
        subtitle: '45-minute productivity plan',
        prompt: 'Mujhe ek practical 45-minute morning routine bana ke do study aur fitness ke liye.',
      },
    ],
  },
};

// i18n strings - English, Hindi, Telugu, Tamil
export type Lang = "en" | "hi" | "te" | "ta";

export const LANGUAGES: { code: Lang; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
  { code: "ta", label: "Tamil", native: "தமிழ்" },
];

export const STR: Record<string, Record<Lang, string>> = {
  // Common
  signIn: { en: "Sign In", hi: "साइन इन", te: "సైన్ ఇన్", ta: "உள்நுழைக" },
  signUp: { en: "Create Account", hi: "खाता बनाएं", te: "ఖాతా సృష్టించండి", ta: "கணக்கை உருவாக்கு" },
  email: { en: "Email", hi: "ईमेल", te: "ఇమెయిల్", ta: "மின்னஞ்சல்" },
  password: { en: "Password", hi: "पासवर्ड", te: "పాస్‌వర్డ్", ta: "கடவுச்சொல்" },
  continueGoogle: { en: "Continue with Google", hi: "Google से जारी रखें", te: "Googleతో కొనసాగించండి", ta: "Google-ஆல் தொடரவும்" },
  // Tabs
  home: { en: "Home", hi: "होम", te: "హోమ్", ta: "முகப்பு" },
  shop: { en: "Shop", hi: "दुकान", te: "షాప్", ta: "கடை" },
  cart: { en: "Cart", hi: "कार्ट", te: "కార్ట్", ta: "கூடை" },
  profile: { en: "Profile", hi: "प्रोफाइल", te: "ప్రొఫైల్", ta: "சுயவிவரம்" },
  // Home
  namaste: { en: "Namaste", hi: "नमस्ते", te: "నమస్తే", ta: "வணக்கம்" },
  blessings: { en: "May today bring blessings", hi: "आज आपको आशीर्वाद मिले", te: "నేడు దీవెనలు తీసుకురావాలి", ta: "இன்று ஆசிர்வாதம் கிடைக்கட்டும்" },
  quoteOfDay: { en: "QUOTE OF THE DAY", hi: "आज का विचार", te: "నేటి సూక్తి", ta: "இன்றைய மேற்கோள்" },
  shopCategory: { en: "Shop by Category", hi: "श्रेणी से खरीदें", te: "విభాగం ద్వారా షాప్", ta: "வகை வாரியாக வாங்க" },
  trending: { en: "Trending Now", hi: "ट्रेंडिंग", te: "ట్రెండింగ్", ta: "பிரபலம்" },
  bestSellers: { en: "Best Sellers", hi: "बेस्ट सेलर्स", te: "బెస్ట్ సెల్లర్స్", ta: "சிறந்த விற்பனை" },
  dailyDarshan: { en: "Daily Darshan", hi: "दैनिक दर्शन", te: "రోజువారీ దర్శనం", ta: "தினசரி தரிசனம்" },
  devotionalVideos: { en: "Devotional Videos", hi: "भक्ति वीडियो", te: "భక్తి వీడియోలు", ta: "பக்தி வீடியோக்கள்" },
  festivalBundles: { en: "Festival Bundles · Save up to 40%", hi: "त्योहार बंडल · 40% तक बचाएं", te: "పండుగ బండిల్స్ · 40% వరకు ఆదా", ta: "திருவிழா தொகுப்புகள் · 40% வரை சேமிக்க" },
  preorders: { en: "Festival Pre-orders · Lock today's price", hi: "त्योहार प्री-ऑर्डर · आज की कीमत बुक करें", te: "ఫెస్టివల్ ప్రీ-ఆర్డర్", ta: "திருவிழா முன்பதிவு" },
  seeAll: { en: "See all", hi: "सभी देखें", te: "అన్నీ చూడండి", ta: "அனைத்தும்" },
  searchPlaceholder: { en: "Search puja items, idols, malas...", hi: "पूजा सामग्री, मूर्ति, माला खोजें...", te: "పూజా వస్తువులు వెతకండి...", ta: "பூஜை பொருட்களை தேடுங்கள்..." },
  // Shop
  shopTitle: { en: "Sacred Marketplace", hi: "पवित्र बाज़ार", te: "పవిత్ర మార్కెట్", ta: "புனித சந்தை" },
  all: { en: "All", hi: "सभी", te: "అన్నీ", ta: "அனைத்தும்" },
  noProducts: { en: "No products found", hi: "कोई उत्पाद नहीं मिला", te: "ఉత్పత్తులు లేవు", ta: "தயாரிப்புகள் இல்லை" },
  voiceSearch: { en: "Tap mic to voice search", hi: "वॉइस सर्च के लिए माइक दबाएं", te: "వాయిస్ సెర్చ్", ta: "குரல் தேடல்" },
  listening: { en: "Listening...", hi: "सुन रहा हूँ...", te: "వింటోంది...", ta: "கேட்கிறது..." },
  // Cart
  cartTitle: { en: "Cart", hi: "कार्ट", te: "కార్ట్", ta: "கூடை" },
  cartEmpty: { en: "Your cart is waiting for blessings", hi: "आपका कार्ट खाली है", te: "మీ కార్ట్ ఖాళీగా ఉంది", ta: "உங்கள் கூடை காலியாக உள்ளது" },
  startShopping: { en: "Start Shopping", hi: "शॉपिंग शुरू करें", te: "షాపింగ్ ప్రారంభించండి", ta: "ஷாப்பிங் தொடங்கு" },
  subtotal: { en: "Subtotal", hi: "उप-योग", te: "ఉప మొత్తం", ta: "துணை மொத்தம்" },
  shipping: { en: "Shipping", hi: "शिपिंग", te: "షిప్పింగ్", ta: "வழங்கல்" },
  total: { en: "Total", hi: "कुल", te: "మొత్తం", ta: "மொத்தம்" },
  proceedCheckout: { en: "Proceed to Checkout", hi: "चेकआउट करें", te: "చెక్అవుట్", ta: "செக்அவுட்" },
  // Product
  addToCart: { en: "Add to Cart", hi: "कार्ट में जोड़ें", te: "కార్ట్‌లో జోడించండి", ta: "கூடையில் சேர்" },
  preorderNow: { en: "Pre-order Now", hi: "अभी प्री-ऑर्डर", te: "ఇప్పుడే ప్రీ-ఆర్డర్", ta: "இப்போதே முன்பதிவு" },
  inStock: { en: "In stock", hi: "स्टॉक में", te: "స్టాక్‌లో", ta: "கையிருப்பில்" },
  outOfStock: { en: "Out of stock", hi: "स्टॉक खत्म", te: "స్టాక్ లేదు", ta: "கையிருப்பில் இல்லை" },
  description: { en: "Description", hi: "विवरण", te: "వివరణ", ta: "விளக்கம்" },
  reviews: { en: "Reviews", hi: "समीक्षाएं", te: "సమీక్షలు", ta: "மதிப்புரைகள்" },
  similar: { en: "Similar items", hi: "समान वस्तुएं", te: "ఇలాంటి వస్తువులు", ta: "ஒத்த பொருட்கள்" },
  // Profile
  myOrders: { en: "My Orders", hi: "मेरे ऑर्डर", te: "నా ఆర్డర్‌లు", ta: "என் ஆர்டர்கள்" },
  wishlist: { en: "Wishlist", hi: "विशलिस्ट", te: "విష్‌లిస్ట్", ta: "விருப்பப்பட்டியல்" },
  savedAddresses: { en: "Saved Addresses", hi: "सहेजे गए पते", te: "సేవ్ చేసిన చిరునామాలు", ta: "சேமித்த முகவரிகள்" },
  language: { en: "Language", hi: "भाषा", te: "భాష", ta: "மொழி" },
  logout: { en: "Logout", hi: "लॉगआउट", te: "లాగౌట్", ta: "வெளியேறு" },
  adminPanel: { en: "Admin Panel", hi: "एडमिन पैनल", te: "అడ్మిన్ ప్యానెల్", ta: "நிர்வாக பேனல்" },
  // Generic
  back: { en: "Back", hi: "वापस", te: "వెనుకకు", ta: "பின்" },
};

let _lang: Lang = "en";
let _listeners: Array<() => void> = [];

export function setLang(l: Lang) {
  _lang = l;
  _listeners.forEach((fn) => fn());
}
export function getLang(): Lang { return _lang; }
export function onLangChange(fn: () => void) {
  _listeners.push(fn);
  return () => { _listeners = _listeners.filter((f) => f !== fn); };
}
export function t(key: string): string {
  const entry = STR[key];
  if (!entry) return key;
  return entry[_lang] || entry.en || key;
}

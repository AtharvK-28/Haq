// Every line the app says, in Hindi and Marathi. TTS speaks `deva`; captions show both.
// Tone: respectful, warm, short (≤12 spoken words), never blames the worker.

import type { Lang, Period } from '../types';

export interface Bilingual {
  deva: string;
  roman: string;
}

const HI = {
  greet: { deva: 'नमस्ते {name} जी। आज का हिसाब बोलिए।', roman: 'Namaste {name} ji. Aaj ka hisaab boliye.' },
  greetShort: { deva: 'नमस्ते {name} जी।', roman: 'Namaste {name} ji.' },
  helplineSay: { deva: 'इंडिया लेबरलाइन बकाया मज़दूरी वापस दिलाने में मदद करती है। कॉल मुफ़्त है: {number}।', roman: 'India Labourline bakaya mazdoori wapas dilane mein madad karti hai. Call muft hai: {number}.' },
  caseIntro: { deva: 'इंडिया लेबरलाइन पर फ़ोन करके यह बोलिए:', roman: 'India Labourline par phone karke yeh boliye:' },
  caseName: { deva: 'मेरा नाम {name} है, मैं दिहाड़ी मज़दूर हूँ।', roman: 'Mera naam {name} hai, main dihaadi mazdoor hoon.' },
  caseWho: { deva: 'मैंने {contractor} ठेकेदार के यहाँ{place} {days} दिन काम किया, {from} से {to} तक।', roman: 'Maine {contractor} thekedaar ke yahan{place} {days} din kaam kiya, {from} se {to} tak.' },
  caseOwed: { deva: '{owed} बाकी है, सबसे पुराना {age} दिन से।', roman: '{owed} baaki hai, sabse purana {age} din se.' },
  caseBroken: { deva: 'ठेकेदार ने {count} बार पैसे देने का वादा तोड़ा।', roman: 'Thekedaar ne {count} baar paise dene ka vaada toda.' },
  caseCuts: { deva: 'मेरी मज़दूरी में से {amount} बिना मेरी मर्ज़ी के काटे।', roman: 'Meri mazdoori mein se {amount} bina meri marzi ke kaate.' },
  caseBuilder: { deva: 'साइट {builder} की है।', roman: 'Site {builder} ki hai.' },
  caseProof: { deva: 'मेरे पास हर दिन का रिकॉर्ड है, आवाज़ से दर्ज और सील किया हुआ।', roman: 'Mere paas har din ka record hai, awaaz se darj aur seal kiya hua.' },
  caseNumber: { deva: 'इंडिया लेबरलाइन का नंबर: 1800 833 9020, कॉल मुफ़्त है।', roman: 'India Labourline ka number: 1800 833 9020, call muft hai.' },
  thekaQ: { deva: '{contractor} ठेकेदार{place}: पूरे काम का {total} का ठेका। सही है?', roman: '{contractor} thekedaar{place}: poore kaam ka {total} ka theka. Sahi hai?' },
  thekaQGot: {
    deva: '{contractor} ठेकेदार{place}: पूरे काम का {total} का ठेका, {got} मिल चुके, {left} काम पूरा होने पर। सही है?',
    roman: '{contractor} thekedaar{place}: poore kaam ka {total} ka theka, {got} mil chuke, {left} kaam poora hone par. Sahi hai?',
  },
  thekaSaved: { deva: 'लिख लिया। काम पूरा हो जाए तो बोलिए: ठेका पूरा हो गया।', roman: 'Likh liya. Kaam poora ho jaye to boliye: theka poora ho gaya.' },
  thekaDayQ: { deva: '{date}, {contractor} ठेकेदार{place}, ठेके का काम। {paid} मिले। सही है?', roman: '{date}, {contractor} thekedaar{place}, theke ka kaam. {paid} mile. Sahi hai?' },
  thekaPayQ: {
    deva: '{date}, {contractor} ठेकेदार से ठेके के {paid} मिले। अब तक {got}, {total} में से। सही है?',
    roman: '{date}, {contractor} thekedaar se theke ke {paid} mile. Ab tak {got}, {total} mein se. Sahi hai?',
  },
  thekaDoneQ: {
    deva: '{contractor} ठेकेदार का ठेका पूरा: कुल {total}, {got} मिल चुके, {left} बाकी। सही है?',
    roman: '{contractor} thekedaar ka theka poora: kul {total}, {got} mil chuke, {left} baaki. Sahi hai?',
  },
  thekaSoFar: {
    deva: '{contractor} का ठेका {total} का है: {got} मिल चुके, {left} काम पूरा होने पर। {days} दिन काम हुआ।',
    roman: '{contractor} ka theka {total} ka hai: {got} mil chuke, {left} kaam poora hone par. {days} din kaam hua.',
  },
  thekaNone: {
    deva: 'अभी कोई ठेका नहीं चल रहा। ऐसे बोलिए: रमेश के साथ पूरा काम बीस हज़ार का ठेका।',
    roman: 'Abhi koi theka nahi chal raha. Aise boliye: Ramesh ke saath poora kaam bees hazaar ka theka.',
  },
  lineTheka: { deva: '{contractor}, पूरे काम का {total} का ठेका', roman: '{contractor}, poore kaam ka {total} ka theka' },
  lineThekaDay: { deva: '{date}, {contractor}, ठेके का काम, {paid} मिले', roman: '{date}, {contractor}, theke ka kaam, {paid} mile' },
  lineThekaDone: { deva: '{date}, {contractor}, ठेका पूरा, {agreed}', roman: '{date}, {contractor}, theka poora, {agreed}' },
  skillQ: {
    deva: 'एक बात बताइए: आप मिस्त्री हैं या हेल्पर? सरकारी न्यूनतम रेट इसी से तय होता है।',
    roman: 'Ek baat bataiye: aap mistri hain ya helper? Sarkari nyuntam rate isi se tay hota hai.',
  },
  skillSaved: { deva: 'लिख लिया: {skill}। अब आपके हर दिन का मिलान सरकारी रेट {min} रोज़ से होगा।', roman: 'Likh liya: {skill}. Ab aapke har din ka milaan sarkari rate {min} roz se hoga.' },
  skillLater: { deva: 'ठीक है। कभी भी बोलिए: मैं मिस्त्री हूँ, या मैं हेल्पर हूँ।', roman: 'Theek hai. Kabhi bhi boliye: main mistri hoon, ya main helper hoon.' },
  builderQ: { deva: '{contractor} ठेकेदार की साइट {builder} की है। सही है?', roman: '{contractor} thekedaar ki site {builder} ki hai. Sahi hai?' },
  builderSaved: {
    deva: 'लिख लिया। शिकायत पत्र में यह नाम आएगा: ठेकेदार पैसे न दे, तो बिल्डर की ज़िम्मेदारी है।',
    roman: 'Likh liya. Shikayat patra mein yeh naam aayega: thekedaar paise na de, to builder ki zimmedari hai.',
  },
  builderNo: { deva: 'ठीक है, नहीं लिखा।', roman: 'Theek hai, nahi likha.' },
  builderWho: { deva: 'किस ठेकेदार की साइट? ऐसे बोलिए: रमेश की साइट लोढा बिल्डर की है।', roman: 'Kis thekedaar ki site? Aise boliye: Ramesh ki site Lodha builder ki hai.' },
  caseNothing: { deva: 'अभी किसी ठेकेदार पर आपका कुछ बाकी नहीं है। इंडिया लेबरलाइन का नंबर: 1800 833 9020।', roman: 'Abhi kisi thekedaar par aapka kuch baaki nahi hai. India Labourline ka number: 1800 833 9020.' },
  greetGuided: { deva: 'नमस्ते {name} जी। आज का हिसाब एक-एक करके लिखते हैं।', roman: 'Namaste {name} ji. Aaj ka hisaab ek-ek karke likhte hain.' },
  greetExample: {
    deva: 'नमस्ते {name} जी। आज का हिसाब एक साथ बोलिए, जैसे: {contractor} के यहाँ काम किया, {agreed} तय, 200 मिले।',
    roman: 'Namaste {name} ji. Aaj ka hisaab ek saath boliye, jaise: {contractor} ke yahan kaam kiya, {agreed} tay, 200 mile.',
  },
  repeatQ: { deva: 'आज भी {contractor} ठेकेदार के यहाँ काम किया{place}, {agreed} तय?', roman: 'Aaj bhi {contractor} thekedaar ke yahan kaam kiya{place}, {agreed} tay?' },
  repeatQNoRate: { deva: 'आज भी {contractor} ठेकेदार के यहाँ काम किया{place}?', roman: 'Aaj bhi {contractor} thekedaar ke yahan kaam kiya{place}?' },
  repeatNo: { deva: 'ठीक है, एक-एक करके पूछती हूँ।', roman: 'Theek hai, ek-ek karke poochhti hoon.' },
  greetWithDraft: { deva: 'नमस्ते {name} जी। पिछली बार की एक एंट्री पुष्टि बाकी है।', roman: 'Namaste {name} ji. Pichhli baar ki ek entry pushti baaki hai.' },
  askName: { deva: 'नमस्ते! मज़दूरी हिसाब में स्वागत है। आपका नाम क्या है?', roman: 'Namaste! Mazdoori Hisaab mein swagat hai. Aapka naam kya hai?' },
  nameSaved: { deva: 'धन्यवाद {name} जी। अब आज का हिसाब एक-एक करके लिखते हैं।', roman: 'Dhanyavaad {name} ji. Ab aaj ka hisaab ek-ek karke likhte hain.' },
  askNameAgain: { deva: 'बस अपना नाम बोलिए, जैसे: मेरा नाम राजू है।', roman: 'Bas apna naam boliye, jaise: mera naam Raju hai.' },
  confirmWork: {
    deva: '{date}, {contractor} ठेकेदार, {site} साइट{extra}। {agreed} तय, {paid} मिले, {balance} बाकी। सही है?',
    roman: '{date}, {contractor} thekedaar, {site} site{extra}. {agreed} tay, {paid} mile, {balance} baaki. Sahi hai?',
  },
  confirmWorkNoSite: {
    deva: '{date}, {contractor} ठेकेदार{extra}। {agreed} तय, {paid} मिले, {balance} बाकी। सही है?',
    roman: '{date}, {contractor} thekedaar{extra}. {agreed} tay, {paid} mile, {balance} baaki. Sahi hai?',
  },
  confirmWorkMulti: {
    deva: '{days} दिन, {from} से {to}, {contractor} ठेकेदार{place}{extra}। रोज़ {agreed} तय, कुल {total}। {paid} मिले, {balance} बाकी। सही है?',
    roman: '{days} din, {from} se {to}, {contractor} thekedaar{place}{extra}. Roz {agreed} tay, kul {total}. {paid} mile, {balance} baaki. Sahi hai?',
  },
  confirmPayment: {
    deva: '{date}, {contractor} ठेकेदार से {paid} मिले। अब {contractor} का बाकी {balance}। सही है?',
    roman: '{date}, {contractor} thekedaar se {paid} mile. Ab {contractor} ka baaki {balance}. Sahi hai?',
  },
  saved: { deva: 'लिख लिया। {contractor} का कुल बाकी {total}।', roman: 'Likh liya. {contractor} ka kul baaki {total}.' },
  savedAllPaid: { deva: 'लिख लिया। {contractor} का सब चुकता है।', roman: 'Likh liya. {contractor} ka sab chukta hai.' },
  balanceOne: { deva: '{contractor} ठेकेदार का कुल {total} बाकी है, {days} दिन का।', roman: '{contractor} thekedaar ka kul {total} baaki hai, {days} din ka.' },
  balanceOneZero: { deva: '{contractor} ठेकेदार का सब चुकता है। कुछ बाकी नहीं।', roman: '{contractor} thekedaar ka sab chukta hai. Kuch baaki nahi.' },
  balanceAll: { deva: 'कुल {total} बाकी है। {breakdown}।', roman: 'Kul {total} baaki hai. {breakdown}.' },
  balanceNone: { deva: 'अभी कोई पैसा बाकी नहीं है।', roman: 'Abhi koi paisa baaki nahi hai.' },
  recordOne: {
    deva: '{contractor} ठेकेदार का रिकॉर्ड बना दिया। आप इसे यूनियन या हेल्पलाइन को भेज सकते हैं।',
    roman: '{contractor} thekedaar ka record bana diya. Aap ise union ya helpline ko bhej sakte hain.',
  },
  recordAll: {
    deva: 'आपका पूरा रिकॉर्ड बना दिया। आप इसे यूनियन या हेल्पलाइन को भेज सकते हैं।',
    roman: 'Aapka poora record bana diya. Aap ise union ya helpline ko bhej sakte hain.',
  },
  summary: {
    deva: '{period}: {days} दिन काम, {earned} कमाए, {received} मिले। कुल बाकी {owed}।',
    roman: '{period}: {days} din kaam, {earned} kamaye, {received} mile. Kul baaki {owed}.',
  },
  summaryEmpty: { deva: '{period} कोई काम दर्ज नहीं है। कुल बाकी {owed}।', roman: '{period} koi kaam darj nahi hai. Kul baaki {owed}.' },
  undoConfirm: { deva: 'आखिरी एंट्री: {what}। हटा दूँ?', roman: 'Aakhri entry: {what}. Hata doon?' },
  undoDone: { deva: 'हटा दी। {contractor} का कुल बाकी {total}।', roman: 'Hata di. {contractor} ka kul baaki {total}.' },
  undoKept: { deva: 'ठीक है, नहीं हटाई।', roman: 'Theek hai, nahi hatayi.' },
  undoNothing: { deva: 'हटाने के लिए कोई एंट्री नहीं है।', roman: 'Hatane ke liye koi entry nahi hai.' },
  noise: { deva: 'आवाज़ साफ़ नहीं आई, एक बार फिर बोलिए।', roman: 'Awaaz saaf nahi aayi, ek baar phir boliye.' },
  slotIntro: { deva: 'कोई बात नहीं, एक-एक करके पूछती हूँ।', roman: 'Koi baat nahi, ek-ek karke poochhti hoon.' },
  askContractor: { deva: 'किस ठेकेदार के पास काम किया?', roman: 'Kis thekedaar ke paas kaam kiya?' },
  askContractorPayment: { deva: 'किस ठेकेदार ने पैसे दिए?', roman: 'Kis thekedaar ne paise diye?' },
  askAgreed: { deva: 'कितने पैसे तय हुए?', roman: 'Kitne paise tay hue?' },
  askPaid: { deva: 'कितने पैसे मिले? कुछ नहीं मिले तो "नहीं" बोलिए।', roman: 'Kitne paise mile? Kuch nahi mile toh "nahi" boliye.' },
  askPaymentAmount: { deva: 'कितने पैसे मिले?', roman: 'Kitne paise mile?' },
  askWhatWrong: { deva: 'क्या गलत है? जैसे बोलिए: 650 नहीं 600।', roman: 'Kya galat hai? Jaise boliye: 650 nahi 600.' },
  confirmYesNo: { deva: 'हाँ या नहीं बोलिए। सही है?', roman: 'Haan ya nahi boliye. Sahi hai?' },
  fuzzyContractor: { deva: '{contractor} ठेकेदार, {site} वाले?', roman: '{contractor} thekedaar, {site} wale?' },
  fuzzyContractorNoSite: { deva: '{contractor} ठेकेदार? सही है?', roman: '{contractor} thekedaar? Sahi hai?' },
  newContractor: { deva: 'नया ठेकेदार: {contractor}। सही है?', roman: 'Naya thekedaar: {contractor}. Sahi hai?' },
  suspiciousPaid: { deva: '{agreed} तय और {paid} मिले? सही है?', roman: '{agreed} tay aur {paid} mile? Sahi hai?' },
  suspiciousHigh: { deva: '{agreed} तय? यह आम से बहुत ज़्यादा है। सही है?', roman: '{agreed} tay? Yeh aam se bahut zyada hai. Sahi hai?' },
  suspiciousLow: { deva: 'सिर्फ़ {agreed}? सही है?', roman: 'Sirf {agreed}? Sahi hai?' },
  discarded: { deva: 'ठीक है, यह एंट्री हटा दी। फिर से बोलिए।', roman: 'Theek hai, yeh entry hata di. Phir se boliye.' },
  silenceNudge: { deva: 'मैं सुन रही हूँ, बोलिए।', roman: 'Main sun rahi hoon, boliye.' },
  silenceEnd: { deva: 'फिर से कॉल करिए। नमस्ते।', roman: 'Phir se call kariye. Namaste.' },
  draftKept: { deva: 'अधूरी एंट्री रख ली है, अगली बार पूछूँगी।', roman: 'Adhoori entry rakh li hai, agli baar poochhungi.' },
  help: { deva: 'आप बोल सकते हैं: आज का काम, कितना बाकी, या रिकॉर्ड बनाओ। सब जानने के लिए बोलिए: मदद।', roman: 'Aap bol sakte hain: aaj ka kaam, kitna baaki, ya record banao. Sab jaanne ke liye boliye: madad.' },
  noContractors: { deva: 'अभी कोई ठेकेदार नहीं है। पहले आज का काम बोलिए।', roman: 'Abhi koi thekedaar nahi hai. Pehle aaj ka kaam boliye.' },
  unknownContractor: { deva: '{contractor} नाम का ठेकेदार नहीं मिला।', roman: '{contractor} naam ka thekedaar nahi mila.' },
  nudgeOverdue: { deva: 'याद दिला दूँ: {contractor} का {total} {days} दिन से बाकी है।', roman: 'Yaad dila doon: {contractor} ka {total} {days} din se baaki hai.' },
  complaintMade: {
    deva: '{contractor} ठेकेदार के खिलाफ़ शिकायत पत्र बना दिया। इस पर अंगूठा या हस्ताक्षर करके यूनियन या लेबर ऑफ़िस में दीजिए।',
    roman: '{contractor} thekedaar ke khilaaf shikayat patra bana diya. Is par angootha ya hastakshar karke union ya labour office mein dijiye.',
  },
  complaintNothing: { deva: '{contractor} का कुछ बाकी नहीं है, शिकायत की ज़रूरत नहीं।', roman: '{contractor} ka kuch baaki nahi hai, shikayat ki zaroorat nahi.' },
  askPin: { deva: 'नमस्ते {name} जी। अपना चार अंकों का पिन बोलिए।', roman: 'Namaste {name} ji. Apna chaar ankon ka PIN boliye.' },
  pinWrong: { deva: 'पिन गलत है। फिर से बोलिए।', roman: 'PIN galat hai. Phir se boliye.' },
  pinLocked: { deva: 'कई बार गलत पिन। थोड़ी देर बाद कॉल करिए।', roman: 'Kai baar galat PIN. Thodi der baad call kariye.' },
  askNewPin: { deva: 'नया चार अंकों का पिन बोलिए। इसे किसी को मत बताइए।', roman: 'Naya chaar ankon ka PIN boliye. Ise kisi ko mat bataiye.' },
  askPinAgain: { deva: 'पक्का करने के लिए वही पिन फिर से बोलिए।', roman: 'Pakka karne ke liye wahi PIN phir se boliye.' },
  pinMismatch: { deva: 'दोनों पिन अलग हैं। नया पिन फिर से बोलिए।', roman: 'Dono PIN alag hain. Naya PIN phir se boliye.' },
  pinSet: { deva: 'पिन लग गया। अगली कॉल पर यही पिन पूछा जाएगा।', roman: 'PIN lag gaya. Agli call par yahi PIN poochha jayega.' },
  pinBadFormat: { deva: 'चार अंक बोलिए, जैसे: चार सात दो एक।', roman: 'Chaar ank boliye, jaise: chaar saat do ek.' },
  workDaysEnough: {
    deva: 'पिछले 12 महीनों में {days} दिन का काम दर्ज है। वेलफ़ेयर बोर्ड के 90 दिन पूरे। प्रमाण पत्र बना दिया।',
    roman: 'Pichhle 12 mahinon mein {days} din ka kaam darj hai. Welfare board ke 90 din poore. Praman patra bana diya.',
  },
  workDaysShort: {
    deva: 'पिछले 12 महीनों में {days} दिन का काम दर्ज है। 90 दिन के लिए {left} दिन और चाहिए।',
    roman: 'Pichhle 12 mahinon mein {days} din ka kaam darj hai. 90 din ke liye {left} din aur chahiye.',
  },
  corroborated: {
    deva: 'इसी दिन इसी साइट पर {count} और साथियों ने भी काम दर्ज किया है। आपका रिकॉर्ड और मज़बूत हुआ।',
    roman: 'Isi din isi site par {count} aur saathiyon ne bhi kaam darj kiya hai. Aapka record aur mazboot hua.',
  },
  unionShareOn: {
    deva: 'ठीक है, आपका रिकॉर्ड यूनियन के साथ साझा होगा। ठेकेदार को कुछ नहीं भेजा जाएगा।',
    roman: 'Theek hai, aapka record union ke saath saajha hoga. Thekedaar ko kuch nahi bheja jayega.',
  },
  unionShareOff: { deva: 'ठीक है, यूनियन के साथ साझा करना बंद कर दिया।', roman: 'Theek hai, union ke saath saajha karna band kar diya.' },
  unionNone: { deva: 'आप अभी किसी यूनियन से जुड़े नहीं हैं।', roman: 'Aap abhi kisi union se jude nahi hain.' },
  confirmAdvance: {
    deva: '{date}, {contractor} ठेकेदार से {paid} एडवांस लिया। आगे की मज़दूरी में कटेगा। सही है?',
    roman: '{date}, {contractor} thekedaar se {paid} advance liya. Aage ki mazdoori mein katega. Sahi hai?',
  },
  advanceOutstanding: {
    deva: 'लिख लिया। {contractor} का {total} एडवांस आप पर बाकी है, आगे की मज़दूरी में कटेगा।',
    roman: 'Likh liya. {contractor} ka {total} advance aap par baaki hai, aage ki mazdoori mein katega.',
  },
  balanceAdvance: { deva: '{contractor} ठेकेदार का {total} एडवांस आप पर बाकी है।', roman: '{contractor} thekedaar ka {total} advance aap par baaki hai.' },
  confirmPromise: { deva: '{contractor} ठेकेदार ने {due} तक {amount} देने का वादा किया। सही है?', roman: '{contractor} thekedaar ne {due} tak {amount} dene ka vaada kiya. Sahi hai?' },
  confirmPromiseNoAmount: { deva: '{contractor} ठेकेदार ने {due} तक पैसे देने का वादा किया। सही है?', roman: '{contractor} thekedaar ne {due} tak paise dene ka vaada kiya. Sahi hai?' },
  promiseSaved: { deva: 'लिख लिया। वादे का दिन आने पर पूछूँगी कि पैसे मिले या नहीं।', roman: 'Likh liya. Vaade ka din aane par poochhungi ki paise mile ya nahi.' },
  askDueDate: { deva: 'कब देने को बोला? जैसे: शनिवार, या 5 तारीख।', roman: 'Kab dene ko bola? Jaise: shanivar, ya 5 tareekh.' },
  askContractorPromise: { deva: 'किस ठेकेदार ने वादा किया?', roman: 'Kis thekedaar ne vaada kiya?' },
  promiseDue: { deva: '{contractor} ठेकेदार ने {due} तक {amount} देने का वादा किया था। पैसे मिले?', roman: '{contractor} thekedaar ne {due} tak {amount} dene ka vaada kiya tha. Paise mile?' },
  promiseDueNoAmount: { deva: '{contractor} ठेकेदार ने {due} तक पैसे देने का वादा किया था। पैसे मिले?', roman: '{contractor} thekedaar ne {due} tak paise dene ka vaada kiya tha. Paise mile?' },
  promiseBroken: { deva: 'ठीक है, लिख लिया कि वादा टूटा। यह शिकायत पत्र में भी आएगा।', roman: 'Theek hai, likh liya ki vaada toota. Yeh shikayat patra mein bhi aayega.' },
  confirmDeduction: { deva: '{date}, {contractor} ठेकेदार ने {amount} काटे। सही है?', roman: '{date}, {contractor} thekedaar ne {amount} kaate. Sahi hai?' },
  deductionSaved: {
    deva: 'लिख लिया। यह कटौती विवाद में दर्ज है, बाकी में से नहीं घटाई। शिकायत में आएगी।',
    roman: 'Likh liya. Yeh katauti vivaad mein darj hai, baaki mein se nahi ghatayi. Shikayat mein aayegi.',
  },
  askDeductionAmount: { deva: 'कितने पैसे काटे?', roman: 'Kitne paise kaate?' },
  askContractorDeduction: { deva: 'किस ठेकेदार ने पैसे काटे?', roman: 'Kis thekedaar ne paise kaate?' },
  confirmIncident: { deva: '{date}, {contractor} ठेकेदार, {site} साइट पर चोट लगी। सही है?', roman: '{date}, {contractor} thekedaar, {site} site par chot lagi. Sahi hai?' },
  confirmIncidentNoSite: { deva: '{date}, {contractor} ठेकेदार के काम पर चोट लगी। सही है?', roman: '{date}, {contractor} thekedaar ke kaam par chot lagi. Sahi hai?' },
  incidentSaved: {
    deva: 'लिख लिया। अपना ख़याल रखिए। डॉक्टर की पर्ची और दवा के बिल संभाल कर रखिए।',
    roman: 'Likh liya. Apna khayal rakhiye. Doctor ki parchi aur dawa ke bill sambhaal kar rakhiye.',
  },
  askContractorIncident: { deva: 'किस ठेकेदार के काम पर चोट लगी?', roman: 'Kis thekedaar ke kaam par chot lagi?' },
  noWorkSaved: { deva: 'ठीक है, लिख लिया कि {date} काम नहीं मिला। गलती हो तो हटाओ बोलिए।', roman: 'Theek hai, likh liya ki {date} kaam nahi mila. Galti ho toh hatao boliye.' },
  whereWorked: { deva: '{date} आपने {contractor} ठेकेदार के पास काम किया।', roman: '{date} aapne {contractor} thekedaar ke paas kaam kiya.' },
  whereWorkedSite: { deva: '{date} आपने {site} साइट पर {contractor} ठेकेदार के पास काम किया।', roman: '{date} aapne {site} site par {contractor} thekedaar ke paas kaam kiya.' },
  whereNoWork: { deva: '{date} काम नहीं मिला था।', roman: '{date} kaam nahi mila tha.' },
  whereNone: { deva: '{date} का कोई काम दर्ज नहीं है।', roman: '{date} ka koi kaam darj nahi hai.' },
  lastPayment: { deva: '{contractor} ठेकेदार ने आखिरी बार {date} {paid} दिए।', roman: '{contractor} thekedaar ne aakhri baar {date} {paid} diye.' },
  lastPaymentAll: { deva: 'आखिरी पैसे {date} {contractor} ठेकेदार से मिले, {paid}।', roman: 'Aakhri paise {date} {contractor} thekedaar se mile, {paid}.' },
  lastPaymentNone: { deva: '{contractor} ठेकेदार से अभी तक कोई पैसा दर्ज नहीं है।', roman: '{contractor} thekedaar se abhi tak koi paisa darj nahi hai.' },
  lastPaymentNoneAll: { deva: 'अभी तक कोई पैसा मिलना दर्ज नहीं है।', roman: 'Abhi tak koi paisa milna darj nahi hai.' },
  contractorDays: { deva: '{contractor} ठेकेदार के पास कुल {days} दिन का काम दर्ज है।', roman: '{contractor} thekedaar ke paas kul {days} din ka kaam darj hai.' },
  readEntriesIntro: { deva: 'आखिरी {count} एंट्री सुनिए।', roman: 'Aakhri {count} entry suniye.' },
  readEntriesDay: { deva: '{date} की {count} एंट्री।', roman: '{date} ki {count} entry.' },
  readEntriesNone: { deva: 'कोई एंट्री नहीं है।', roman: 'Koi entry nahi hai.' },
  lineWork: { deva: '{date}, {contractor}, {agreed} तय, {paid} मिले', roman: '{date}, {contractor}, {agreed} tay, {paid} mile' },
  linePayment: { deva: '{date}, {contractor} से {paid} मिले', roman: '{date}, {contractor} se {paid} mile' },
  lineAdvance: { deva: '{date}, {contractor} से {paid} एडवांस', roman: '{date}, {contractor} se {paid} advance' },
  linePromise: { deva: '{contractor} का {due} तक देने का वादा', roman: '{contractor} ka {due} tak dene ka vaada' },
  lineBroken: { deva: '{date}, {contractor} का वादा टूटा', roman: '{date}, {contractor} ka vaada toota' },
  lineDeduction: { deva: '{date}, {contractor} ने {amount} काटे', roman: '{date}, {contractor} ne {amount} kaate' },
  lineIncident: { deva: '{date}, {contractor} के काम पर चोट', roman: '{date}, {contractor} ke kaam par chot' },
  lineComplaintFiled: { deva: '{date}, {contractor} की शिकायत दी', roman: '{date}, {contractor} ki shikayat di' },
  lineHearing: { deva: '{contractor} वाले मामले की सुनवाई {due}', roman: '{contractor} wale maamle ki sunwai {due}' },
  lineComplaintClosed: { deva: '{date}, {contractor} की शिकायत बंद', roman: '{date}, {contractor} ki shikayat band' },
  lineNoWork: { deva: '{date}, काम नहीं मिला', roman: '{date}, kaam nahi mila' },
  undoDoneNote: { deva: 'हटा दी।', roman: 'Hata di.' },
  langSwitched: { deva: 'ठीक है, अब मैं हिंदी में बोलूँगी।', roman: 'Theek hai, ab main Hindi mein bolungi.' },
  helpFull: {
    deva: 'आप बोल सकते हैं: आज का काम और पैसे, एडवांस, कटौती, ठेकेदार का वादा, चोट, या काम नहीं मिला। पूछ सकते हैं: कितना बाकी, कल कहाँ काम किया, आखिरी पैसे कब मिले, पिछली एंट्री सुनाओ। और: हटाओ, शिकायत बनाओ, रिकॉर्ड बनाओ, मराठी में बोलो।',
    roman: 'Aap bol sakte hain: aaj ka kaam aur paise, advance, katauti, thekedaar ka vaada, chot, ya kaam nahi mila. Poochh sakte hain: kitna baaki, kal kahan kaam kiya, aakhri paise kab mile, pichhli entry sunao. Aur: hatao, shikayat banao, record banao, Marathi mein bolo.',
  },
  confirmFix: { deva: '{what}। इसमें {from} की जगह {to} कर दूँ?', roman: '{what}. Isme {from} ki jagah {to} kar doon?' },
  fixDone: {
    deva: 'ठीक कर दिया। पुरानी एंट्री रिकॉर्ड में कटी हुई दिखेगी। {contractor} का कुल बाकी {total}।',
    roman: 'Theek kar diya. Puraani entry record mein kati hui dikhegi. {contractor} ka kul baaki {total}.',
  },
  fixKept: { deva: 'ठीक है, नहीं बदला।', roman: 'Theek hai, nahi badla.' },
  fixNotFound: {
    deva: 'वह एंट्री नहीं मिली। तारीख और रकम के साथ बोलिए, जैसे: कल का 650 नहीं 600 था।',
    roman: 'Woh entry nahi mili. Tareekh aur rakam ke saath boliye, jaise: kal ka 650 nahi 600 tha.',
  },
  checkWho: { deva: 'किस ठेकेदार के बारे में पूछना है?', roman: 'Kis thekedaar ke baare mein poochhna hai?' },
  checkWarn: {
    deva: '{contractor} के साथ {workers} साथियों ने काम किया। इनमें से {owedWorkers} का {owed} बाकी है, सबसे पुराना {days} दिन से।{extra} संभल के, पहले पैसे की बात पक्की कर लीजिए।',
    roman: '{contractor} ke saath {workers} saathiyon ne kaam kiya. Inmein se {owedWorkers} ka {owed} baaki hai, sabse puraana {days} din se.{extra} Sambhal ke, pehle paise ki baat pakki kar lijiye.',
  },
  checkOwed: {
    deva: '{contractor} के साथ {workers} साथियों ने काम किया। इनमें से {owedWorkers} का {owed} अभी बाकी है, पर पुराना नहीं।{extra}',
    roman: '{contractor} ke saath {workers} saathiyon ne kaam kiya. Inmein se {owedWorkers} ka {owed} abhi baaki hai, par puraana nahi.{extra}',
  },
  checkGood: {
    deva: '{contractor} के साथ {workers} साथियों ने काम किया। सबका पैसा मिल गया, कोई शिकायत नहीं।{extra}',
    roman: '{contractor} ke saath {workers} saathiyon ne kaam kiya. Sabka paisa mil gaya, koi shikayat nahi.{extra}',
  },
  checkUnknown: {
    deva: '{contractor} के बारे में अभी काफ़ी जानकारी नहीं है। काम करें तो रोज़ हिसाब लिखवाइए।',
    roman: '{contractor} ke baare mein abhi kaafi jaankari nahi hai. Kaam karein toh roz hisaab likhwaiye.',
  },
  rateAt: {
    deva: 'पिछले 7 दिन में {site} में {workers} साथियों को रोज़ {min} से {max} मिले, आम तौर पर {typical}।',
    roman: 'Pichhle 7 din mein {site} mein {workers} saathiyon ko roz {min} se {max} mile, aam taur par {typical}.',
  },
  rateAll: {
    deva: 'पिछले 7 दिन में {workers} साथियों को रोज़ {min} से {max} मिले, आम तौर पर {typical}।',
    roman: 'Pichhle 7 din mein {workers} saathiyon ko roz {min} se {max} mile, aam taur par {typical}.',
  },
  rateNoneAt: { deva: '{site} में अभी काफ़ी साथियों का हिसाब नहीं है, इसलिए रेट नहीं बता सकती।', roman: '{site} mein abhi kaafi saathiyon ka hisaab nahi hai, isliye rate nahi bata sakti.' },
  rateNone: { deva: 'अभी काफ़ी साथियों का हिसाब नहीं है, इसलिए रेट नहीं बता सकती।', roman: 'Abhi kaafi saathiyon ka hisaab nahi hai, isliye rate nahi bata sakti.' },
  rateYours: { deva: 'आपको आखिरी बार {yours} मिले थे।', roman: 'Aapko aakhri baar {yours} mile the.' },
  rateYoursLow: { deva: 'आपको आखिरी बार {yours} मिले थे, यह कम है। अगली बार {typical} माँगिए।', roman: 'Aapko aakhri baar {yours} mile the, yeh kam hai. Agli baar {typical} maangiye.' },
  minWage: {
    deva: 'सरकारी कम से कम मज़दूरी लगभग {min} रोज़ है। इस महीने {days} दिन आपको इससे कम मिला, कुल {gap} का फ़र्क।',
    roman: 'Sarkari kam se kam mazdoori lagbhag {min} roz hai. Is mahine {days} din aapko isse kam mila, kul {gap} ka fark.',
  },
  minWageOk: { deva: 'सरकारी कम से कम मज़दूरी लगभग {min} रोज़ है। इस महीने आपको इससे कम नहीं मिला।', roman: 'Sarkari kam se kam mazdoori lagbhag {min} roz hai. Is mahine aapko isse kam nahi mila.' },
  belowMinWage: { deva: 'याद रखिए, सरकारी कम से कम लगभग {min} रोज़ है। यह {gap} कम है।', roman: 'Yaad rakhiye, sarkari kam se kam lagbhag {min} roz hai. Yeh {gap} kam hai.' },
  homeNoteMade: { deva: 'घर के लिए इस हफ़्ते का हिसाब तैयार है। शेयर दबाकर व्हाट्सऐप पर भेजिए।', roman: 'Ghar ke liye is hafte ka hisaab taiyaar hai. Share dabakar WhatsApp par bhejiye.' },
  witnessNoEntry: { deva: 'गवाही के लिए कोई काम की एंट्री नहीं मिली।', roman: 'Gawaahi ke liye koi kaam ki entry nahi mili.' },
  witnessAsked: {
    deva: 'ठीक है, {name} से उनकी अगली कॉल पर पूछा जाएगा। हाँ कहने पर आपका {date} का दिन और पक्का होगा।',
    roman: 'Theek hai, {name} se unki agli call par poochha jayega. Haan kehne par aapka {date} ka din aur pakka hoga.',
  },
  witnessUnknown: { deva: '{name} नाम के साथी यूनियन में नहीं मिले।', roman: '{name} naam ke saathi union mein nahi mile.' },
  witnessQ: {
    deva: '{from} कह रहे हैं कि {date} आप {site} साइट पर {contractor} ठेकेदार के यहाँ उनके साथ थे। सही है?',
    roman: '{from} keh rahe hain ki {date} aap {site} site par {contractor} thekedaar ke yahan unke saath the. Sahi hai?',
  },
  witnessQNoSite: {
    deva: '{from} कह रहे हैं कि {date} आप {contractor} ठेकेदार के यहाँ उनके साथ थे। सही है?',
    roman: '{from} keh rahe hain ki {date} aap {contractor} thekedaar ke yahan unke saath the. Sahi hai?',
  },
  witnessYes: { deva: 'शुक्रिया। {from} का वह दिन और पक्का हो गया।', roman: 'Shukriya. {from} ka woh din aur pakka ho gaya.' },
  witnessNo: { deva: 'ठीक है, लिख लिया कि आप साथ नहीं थे।', roman: 'Theek hai, likh liya ki aap saath nahi the.' },
  schemesEligible: {
    deva: 'आपके {days} दिन का काम दर्ज है, 90 की शर्त पूरी। बोर्ड में पंजीकरण के बाद ये मदद मिल सकती है: बच्चों की पढ़ाई, दुर्घटना में मदद, और पहली शादी के लिए ₹30,000। यूनियन के साथ फ़ॉर्म V, आधार और यह प्रमाण पत्र ले जाइए।',
    roman: 'Aapke {days} din ka kaam darj hai, 90 ki shart poori. Board mein panjikaran ke baad yeh madad mil sakti hai: bachchon ki padhai, durghatna mein madad, aur pehli shaadi ke liye ₹30,000. Union ke saath Form V, Aadhaar aur yeh praman patra le jaiye.',
  },
  schemesShort: {
    deva: 'बोर्ड की योजनाओं के लिए 12 महीने में 90 दिन का काम चाहिए। आपके {days} हैं, {left} और चाहिए। रोज़ हिसाब लिखवाते रहिए।',
    roman: 'Board ki yojanaon ke liye 12 mahine mein 90 din ka kaam chahiye. Aapke {days} hain, {left} aur chahiye. Roz hisaab likhwate rahiye.',
  },
  escalate15: { deva: '{contractor} का {total} {days} दिन से बाकी है। शिकायत पत्र बना दूँ?', roman: '{contractor} ka {total} {days} din se baaki hai. Shikayat patra bana doon?' },
  escalate30: {
    deva: '{contractor} का {total} {days} दिन से बाकी है, एक महीने से ज़्यादा। लेबर ऑफ़िस के लिए पूरी फ़ाइल बना दूँ?',
    roman: '{contractor} ka {total} {days} din se baaki hai, ek mahine se zyada. Labour office ke liye poori file bana doon?',
  },
  escalateLater: { deva: 'ठीक है। जब चाहें बोलिए: शिकायत बनाओ।', roman: 'Theek hai. Jab chahein boliye: shikayat banao.' },
  claimMade: {
    deva: 'लेबर ऑफ़िस के लिए पूरी फ़ाइल तैयार है: हर दिन का हिसाब, टूटे वादे, कटौती, साथियों की गवाही और सरकारी रेट से फ़र्क। यूनियन के साथ ले जाइए। पैसा वापस दिलाने में इंडिया लेबरलाइन मदद करती है, कॉल मुफ़्त है: 1800 833 9020।',
    roman: 'Labour office ke liye poori file taiyaar hai: har din ka hisaab, toote vaade, katauti, saathiyon ki gawaahi aur sarkari rate se fark. Union ke saath le jaiye. Paisa wapas dilane mein India Labourline madad karti hai, call muft hai: 1800 833 9020.',
  },
  collectiveQ: {
    deva: '{contractor} पर आप जैसे {count} साथियों का पैसा रुका है। सब मिलकर यूनियन से एक साथ शिकायत करें? जब {needed} साथी हाँ कहेंगे, तभी शिकायत जाएगी।',
    roman: '{contractor} par aap jaise {count} saathiyon ka paisa ruka hai. Sab milkar union se ek saath shikayat karein? Jab {needed} saathi haan kahenge, tabhi shikayat jayegi.',
  },
  collectiveYes: {
    deva: 'ठीक है। जब {needed} साथी हाँ कहेंगे, तभी यूनियन सबकी तरफ़ से एक साथ शिकायत करेगी। तब तक कुछ नहीं भेजा जाएगा।',
    roman: 'Theek hai. Jab {needed} saathi haan kahenge, tabhi union sabki taraf se ek saath shikayat karegi. Tab tak kuch nahi bheja jayega.',
  },
  collectiveNo: { deva: 'ठीक है, आपकी मर्ज़ी।', roman: 'Theek hai, aapki marzi.' },
  askScript: {
    deva: 'ऐसे बोलिए: “{contractor} जी, मेरा {days} दिन का {total} बाकी है, {since} से। मेरे पास हर दिन का हिसाब लिखा है। कब तक दे देंगे? एक पक्की तारीख बता दीजिए।” वो जो दिन बताएँ, मुझे बोलिए, मैं याद दिलाऊँगी।',
    roman: 'Aise boliye: “{contractor} ji, mera {days} din ka {total} baaki hai, {since} se. Mere paas har din ka hisaab likha hai. Kab tak de denge? Ek pakki tareekh bata dijiye.” Woh jo din batayein, mujhe boliye, main yaad dilaungi.',
  },
  scriptNothing: { deva: '{contractor} का कुछ बाकी नहीं है।', roman: '{contractor} ka kuch baaki nahi hai.' },
  paydayKnown: {
    deva: '{contractor} आम तौर पर {weekday} को पैसे देते हैं: पिछली {of} बार में से {times} बार।',
    roman: '{contractor} aam taur par {weekday} ko paise dete hain: pichhli {of} baar mein se {times} baar.',
  },
  paydayUnknown: { deva: '{contractor} के पैसे देने का अभी कोई पक्का दिन नहीं दिखा।', roman: '{contractor} ke paise dene ka abhi koi pakka din nahi dikha.' },
  paydayToday: {
    deva: 'आज {weekday} है। {contractor} आम तौर पर आज पैसे देते हैं, और {total} बाकी है। आज माँग लीजिए।',
    roman: 'Aaj {weekday} hai. {contractor} aam taur par aaj paise dete hain, aur {total} baaki hai. Aaj maang lijiye.',
  },
  paydayTomorrow: {
    deva: 'कल {weekday} है। {contractor} आम तौर पर {weekday} को पैसे देते हैं, और {total} बाकी है। कल माँग लीजिए।',
    roman: 'Kal {weekday} hai. {contractor} aam taur par {weekday} ko paise dete hain, aur {total} baaki hai. Kal maang lijiye.',
  },
  crewQ: {
    deva: '{from} ने लिखवाया है कि {date} आप {site} साइट पर {contractor} ठेकेदार के यहाँ थे, {agreed} तय। अपनी डायरी में लिख दूँ?',
    roman: '{from} ne likhwaya hai ki {date} aap {site} site par {contractor} thekedaar ke yahan the, {agreed} tay. Apni diary mein likh doon?',
  },
  crewQNoSite: {
    deva: '{from} ने लिखवाया है कि {date} आप {contractor} ठेकेदार के यहाँ थे, {agreed} तय। अपनी डायरी में लिख दूँ?',
    roman: '{from} ne likhwaya hai ki {date} aap {contractor} thekedaar ke yahan the, {agreed} tay. Apni diary mein likh doon?',
  },
  crewNo: { deva: 'ठीक है, नहीं लिखा।', roman: 'Theek hai, nahi likha.' },
  crewAlready: { deva: 'यह दिन आपकी डायरी में पहले से लिखा है।', roman: 'Yeh din aapki diary mein pehle se likha hai.' },
  crewAsked: { deva: '{names} की डायरी में भी यह दिन जाएगा, उनकी अगली कॉल पर उनसे पूछकर।', roman: '{names} ki diary mein bhi yeh din jayega, unki agli call par unse poochhkar.' },
  crewMissing: { deva: '{names} यूनियन में नहीं मिले।', roman: '{names} union mein nahi mile.' },
  linePhoto: { deva: '{date}, फ़ोटो सबूत', roman: '{date}, photo saboot' },
  chaiLine: { deva: 'हक़ की बात, चाय के साथ: {line}', roman: 'Haq ki baat, chai ke saath: {line}' },
  confirmPaymentBank: {
    deva: 'बैंक SMS से: {date}, {contractor} ठेकेदार से {paid} मिले। अब {contractor} का बाकी {balance}। सही है?',
    roman: 'Bank SMS se: {date}, {contractor} thekedaar se {paid} mile. Ab {contractor} ka baaki {balance}. Sahi hai?',
  },
  peshgiStuck: {
    deva: '{contractor} ठेकेदार से {since} {advance} का एडवांस लिया था। उसके बाद {days} दिन काम किया, फिर भी {debt} बाकी है, एडवांस कम नहीं हुआ। क्या इस एडवांस की वजह से आप उनका काम छोड़ नहीं सकते?',
    roman: '{contractor} thekedaar se {since} {advance} ka advance liya tha. Uske baad {days} din kaam kiya, phir bhi {debt} baaki hai, advance kam nahi hua. Kya is advance ki wajah se aap unka kaam chhod nahi sakte?',
  },
  peshgiBonded: {
    deva: 'तो यह बंधुआ मज़दूरी हो सकती है, जो 1976 के बंधुआ मज़दूरी उन्मूलन क़ानून में ग़ैरक़ानूनी है। यह साबित होने पर क़ानून ऐसा कर्ज़ ख़त्म मानता है। लेबर ऑफ़िस की फ़ाइल बना दी है, इसमें आपके हर दिन का रिकॉर्ड है। इसे यूनियन या लेबर ऑफ़िस में दिखाइए।',
    roman: 'To yeh bandhua mazdoori ho sakti hai, jo 1976 ke Bandhua Mazdoori Unmoolan kaanoon mein gairkaanooni hai. Yeh saabit hone par kaanoon aisa karz khatam maanta hai. Labour office ki file bana di hai, ismein aapke har din ka record hai. Ise union ya labour office mein dikhaiye.',
  },
  peshgiNo: { deva: 'ठीक है। एडवांस मज़दूरी में से कटना चाहिए; हर दिन बोलते रहिए, रिकॉर्ड आपके पास है।', roman: 'Theek hai. Advance mazdoori mein se katna chahiye; har din bolte rahiye, record aapke paas hai.' },
  peshgiOvercut: {
    deva: '{contractor} ठेकेदार ने {advance} एडवांस दिया था, पर अब तक {cut} काट लिए, यानी {extra} ज़्यादा। लेबर ऑफ़िस की फ़ाइल बनाऊँ?',
    roman: '{contractor} thekedaar ne {advance} advance diya tha, par ab tak {cut} kaat liye, yaani {extra} zyada. Labour office ki file banaun?',
  },
  peshgiOvercutYes: { deva: 'फ़ाइल बना दी है; ज़्यादा कटे पैसे इसमें दर्ज हैं। इसे यूनियन या लेबर ऑफ़िस में दिखाइए।', roman: 'File bana di hai; zyada kate paise ismein darj hain. Ise union ya labour office mein dikhaiye.' },
  goalSet: { deva: 'लिख लिया: {target}{amount} बचाने हैं।', roman: 'Likh liya: {target}{amount} bachane hain.' },
  goalPace: { deva: 'यानी {days} दिन में रोज़ करीब {perDay}।', roman: 'Yaani {days} din mein roz kareeb {perDay}.' },
  goalTip: { deva: 'जब भी गुल्लक में पैसे डालें, बोलिए: आज 200 बचाए।', roman: 'Jab bhi gullak mein paise daalein, boliye: aaj 200 bachaye.' },
  goalHow: { deva: 'कितना बचाना है? जैसे: दिवाली तक 5000 बचाने हैं।', roman: 'Kitna bachana hai? Jaise: Diwali tak 5000 bachane hain.' },
  savedMoney: { deva: 'शाबाश! गुल्लक में {amount} डाले, अब {saved} जमा हैं। गलती हो तो हटाओ बोलिए।', roman: 'Shabaash! Gullak mein {amount} daale, ab {saved} jama hain. Galti ho to hatao boliye.' },
  withdrawn: { deva: 'लिख लिया: गुल्लक से {amount} निकाले, अब {saved} बचे हैं।', roman: 'Likh liya: gullak se {amount} nikale, ab {saved} bache hain.' },
  savingTooMuch: { deva: 'गुल्लक में अभी {saved} ही हैं।', roman: 'Gullak mein abhi {saved} hi hain.' },
  goalLeft: { deva: '{forWhat}{left} और चाहिए।', roman: '{forWhat}{left} aur chahiye.' },
  goalReached: { deva: 'लक्ष्य पूरा! {forWhat}{goal} जमा हो गए।', roman: 'Lakshya poora! {forWhat}{goal} jama ho gaye.' },
  goalStatus: { deva: 'गुल्लक में {saved} जमा हैं।', roman: 'Gullak mein {saved} jama hain.' },
  goalNone: { deva: 'अभी गुल्लक खाली है। लक्ष्य बोलिए, जैसे: दिवाली तक 5000 बचाने हैं।', roman: 'Abhi gullak khaali hai. Lakshya boliye, jaise: Diwali tak 5000 bachane hain.' },
  goalNudge: {
    deva: '{forWhat}गुल्लक में {left} और चाहिए। इसमें से कुछ डालना हो तो बोलिए: 200 बचाए।',
    roman: '{forWhat}gullak mein {left} aur chahiye. Isme se kuch daalna ho to boliye: 200 bachaye.',
  },
  lineGoal: { deva: 'लक्ष्य: {amount} बचाने हैं', roman: 'lakshya: {amount} bachane hain' },
  lineSaving: { deva: '{date}, गुल्लक में {amount}', roman: '{date}, gullak mein {amount}' },
  lineWithdraw: { deva: '{date}, गुल्लक से {amount} निकाले', roman: '{date}, gullak se {amount} nikale' },
  complaintWho: { deva: 'किस ठेकेदार की शिकायत? जैसे: रमेश की शिकायत दे दी।', roman: 'Kis thekedaar ki shikayat? Jaise: Ramesh ki shikayat de di.' },
  complaintFiled: {
    deva: 'लिख लिया: {date} {contractor} ठेकेदार की शिकायत{where} दी। सुनवाई की तारीख मिले तो बोलिए, जैसे: सुनवाई 5 तारीख को है।',
    roman: 'Likh liya: {date} {contractor} thekedaar ki shikayat{where} di. Sunwai ki tareekh mile to boliye, jaise: sunwai 5 tareekh ko hai.',
  },
  complaintFiledHearing: {
    deva: 'लिख लिया: {date} {contractor} ठेकेदार की शिकायत{where} दी, सुनवाई {due} है। एक दिन पहले याद दिलाऊँगी।',
    roman: 'Likh liya: {date} {contractor} thekedaar ki shikayat{where} di, sunwai {due} hai. Ek din pehle yaad dilaungi.',
  },
  hearingSaved: {
    deva: 'लिख लिया: {contractor} ठेकेदार वाले मामले की सुनवाई {due} है। एक दिन पहले याद दिलाऊँगी।',
    roman: 'Likh liya: {contractor} thekedaar wale maamle ki sunwai {due} hai. Ek din pehle yaad dilaungi.',
  },
  hearingWhen: { deva: 'सुनवाई कब है? तारीख के साथ बोलिए, जैसे: सुनवाई 5 तारीख को है।', roman: 'Sunwai kab hai? Tareekh ke saath boliye, jaise: sunwai 5 tareekh ko hai.' },
  complaintClosed: { deva: 'लिख लिया: {contractor} ठेकेदार की शिकायत {date} बंद हुई।', roman: 'Likh liya: {contractor} thekedaar ki shikayat {date} band hui.' },
  complaintLeftOwed: { deva: 'रिकॉर्ड में अभी भी {total} बाकी है।', roman: 'Record mein abhi bhi {total} baaki hai.' },
  complaintLeftNone: { deva: 'अब उनका कुछ बाकी नहीं।', roman: 'Ab unka kuch baaki nahi.' },
  complaintNone: { deva: 'अभी कोई शिकायत दर्ज नहीं है। शिकायत देने के बाद बोलिए: शिकायत दे दी।', roman: 'Abhi koi shikayat darj nahi hai. Shikayat dene ke baad boliye: shikayat de di.' },
  complaintStory: { deva: 'आपने {contractor} ठेकेदार की शिकायत {date}{where} दी थी।', roman: 'Aapne {contractor} thekedaar ki shikayat {date}{where} di thi.' },
  complaintNextHearing: { deva: 'सुनवाई {due} है।', roman: 'Sunwai {due} hai.' },
  complaintLastHearing: { deva: 'पिछली सुनवाई {due} थी। अगली तारीख मिले तो बोलिए।', roman: 'Pichhli sunwai {due} thi. Agli tareekh mile to boliye.' },
  complaintNoHearing: { deva: 'सुनवाई की तारीख अभी दर्ज नहीं है।', roman: 'Sunwai ki tareekh abhi darj nahi hai.' },
  complaintPaidSince: { deva: 'तब से उन्होंने {amount} दिए; अभी {total} बाकी है।', roman: 'Tab se unhone {amount} diye; abhi {total} baaki hai.' },
  complaintNothingSince: { deva: 'तब से उन्होंने कुछ नहीं दिया; {total} अभी भी बाकी है।', roman: 'Tab se unhone kuch nahi diya; {total} abhi bhi baaki hai.' },
  complaintClosedOn: { deva: 'यह शिकायत {date} बंद हुई।', roman: 'Yeh shikayat {date} band hui.' },
  hearingTomorrow: {
    deva: 'याद रहे: कल {contractor} ठेकेदार वाले मामले की सुनवाई है। क्लेम फ़ाइल और सब कागज़ साथ ले जाइए।',
    roman: 'Yaad rahe: kal {contractor} thekedaar wale maamle ki sunwai hai. Claim file aur sab kaagaz saath le jaiye.',
  },
  hearingToday: {
    deva: 'आज {contractor} ठेकेदार वाले मामले की सुनवाई है। क्लेम फ़ाइल और सब कागज़ साथ ले जाइए।',
    roman: 'Aaj {contractor} thekedaar wale maamle ki sunwai hai. Claim file aur sab kaagaz saath le jaiye.',
  },
  hearingPassed: {
    deva: '{contractor} ठेकेदार वाले मामले की सुनवाई {date} थी। अगली तारीख मिली हो तो बोलिए, जैसे: सुनवाई 5 तारीख को है।',
    roman: '{contractor} thekedaar wale maamle ki sunwai {date} thi. Agli tareekh mili ho to boliye, jaise: sunwai 5 tareekh ko hai.',
  },
  personSame: { deva: 'जी {name} जी, आपकी ही डायरी खुली है। बोलिए।', roman: 'Ji {name} ji, aapki hi diary khuli hai. Boliye.' },
  personSwitch: { deva: 'नमस्ते {name} जी। आपकी डायरी खोल रही हूँ।', roman: 'Namaste {name} ji. Aapki diary khol rahi hoon.' },
  householdNew: {
    deva: 'इस फ़ोन पर {name} जी की डायरी नहीं है। {name} जी की अलग डायरी बनाऊँ? {owner} जी का हिसाब अलग रहेगा।',
    roman: 'Is phone par {name} ji ki diary nahi hai. {name} ji ki alag diary banaun? {owner} ji ka hisaab alag rahega.',
  },
  householdMade: {
    deva: '{name} जी की नई डायरी बन गई। चाहें तो "पिन लगाओ" बोलकर इसे अपने पिन से बंद कर सकते हैं।',
    roman: '{name} ji ki nayi diary ban gayi. Chahein to "PIN lagao" bolkar ise apne PIN se band kar sakte hain.',
  },
  householdKept: { deva: 'ठीक है। {owner} जी की डायरी ही चल रही है।', roman: 'Theek hai. {owner} ji ki diary hi chal rahi hai.' },
  householdFull: { deva: 'इस फ़ोन पर पहले से चार डायरी हैं, और नहीं बन सकती।', roman: 'Is phone par pehle se chaar diary hain, aur nahi ban sakti.' },
  reconcileWho: { deva: 'किस ठेकेदार का हिसाब मिलाना है?', roman: 'Kis thekedaar ka hisaab milana hai?' },
  reconcileMatch: { deva: 'आपका और {contractor} का हिसाब मिलता है: {total} बाकी।', roman: 'Aapka aur {contractor} ka hisaab milta hai: {total} baaki.' },
  reconcileMore: {
    deva: 'आपके लिखे हिसाब से {mine} बाकी है; {contractor} {theirs} बोल रहे हैं, जो ज़्यादा है। उनसे पूछ लीजिए।',
    roman: 'Aapke likhe hisaab se {mine} baaki hai; {contractor} {theirs} bol rahe hain, jo zyada hai. Unse poochh lijiye.',
  },
  reconcileLess: {
    deva: 'आपके हिसाब से {mine} बाकी है: {breakdown}। {contractor} {theirs} बोल रहे हैं, {diff} का फ़र्क है। {hint} शिकायत पत्र बनाऊँ?',
    roman: 'Aapke hisaab se {mine} baaki hai: {breakdown}. {contractor} {theirs} bol rahe hain, {diff} ka fark hai. {hint} Shikayat patra banaun?',
  },
  hintDays: { deva: 'शायद {dates} का दिन उनके हिसाब में नहीं है।', roman: 'Shayad {dates} ka din unke hisaab mein nahi hai.' },
  hintOther: { deva: 'शायद कोई भुगतान आपने नहीं लिखवाया, या कोई दिन उनके हिसाब से छूट गया।', roman: 'Shayad koi bhugtaan aapne nahi likhwaya, ya koi din unke hisaab se chhoot gaya.' },
  reconcileKept: { deva: 'ठीक है। हर दिन आपकी डायरी में सील है, जब चाहें दिखा सकते हैं।', roman: 'Theek hai. Har din aapki diary mein seal hai, jab chahein dikha sakte hain.' },
  yearStory: {
    deva: 'आपका साल: {days} दिन काम, {earned} कमाए। सबसे ज़्यादा {contractor} के साथ, {cdays} दिन। {owed} अभी भी बाकी है। आपकी दीवार {days} ईंट की है।',
    roman: 'Aapka saal: {days} din kaam, {earned} kamaye. Sabse zyada {contractor} ke saath, {cdays} din. {owed} abhi bhi baaki hai. Aapki deewar {days} eent ki hai.',
  },
  yearStoryPaid: {
    deva: 'आपका साल: {days} दिन काम, {earned} कमाए। सबसे ज़्यादा {contractor} के साथ, {cdays} दिन। सारा पैसा मिल गया। आपकी दीवार {days} ईंट की है।',
    roman: 'Aapka saal: {days} din kaam, {earned} kamaye. Sabse zyada {contractor} ke saath, {cdays} din. Saara paisa mil gaya. Aapki deewar {days} eent ki hai.',
  },
  yearEmpty: { deva: 'पिछले 12 महीनों में अभी कोई काम दर्ज नहीं है।', roman: 'Pichhle 12 mahinon mein abhi koi kaam darj nahi hai.' },
  confirmAgreement: {
    deva: 'पक्की बात: {contractor} ठेकेदार, {site} साइट, रोज़ {rate}{days}, {date} से। सही है?',
    roman: 'Pakki baat: {contractor} thekedaar, {site} site, roz {rate}{days}, {date} se. Sahi hai?',
  },
  confirmAgreementNoSite: {
    deva: 'पक्की बात: {contractor} ठेकेदार, रोज़ {rate}{days}, {date} से। सही है?',
    roman: 'Pakki baat: {contractor} thekedaar, roz {rate}{days}, {date} se. Sahi hai?',
  },
  agreementSaved: { deva: 'लिख लिया। अब हर दिन का हिसाब इस बात से मिलाऊँगी।', roman: 'Likh liya. Ab har din ka hisaab is baat se milaungi.' },
  agreementMismatch: {
    deva: '{date} रोज़ {rate} की पक्की बात हुई थी, अभी {agreed} बोल रहे हैं। {agreed} ही लिखूँ?',
    roman: '{date} roz {rate} ki pakki baat hui thi, abhi {agreed} bol rahe hain. {agreed} hi likhun?',
  },
  askContractorAgreement: { deva: 'किस ठेकेदार के साथ बात पक्की हुई?', roman: 'Kis thekedaar ke saath baat pakki hui?' },
  lineAgreement: { deva: '{date}, {contractor} के साथ रोज़ {rate} की पक्की बात', roman: '{date}, {contractor} ke saath roz {rate} ki pakki baat' },
  confirmPaymentExtra: {
    deva: '{prefix}{date}, {contractor} ठेकेदार से {paid} मिले। यह बाकी से {extra} ज़्यादा है, आगे के काम में जुड़ जाएगा। सही है?',
    roman: '{prefix}{date}, {contractor} thekedaar se {paid} mile. Yeh baaki se {extra} zyada hai, aage ke kaam mein jud jayega. Sahi hai?',
  },
  smsFrom: { deva: 'बैंक SMS: {amount}, {date}, भेजने वाले: {payer}।', roman: 'Bank SMS: {amount}, {date}, bhejne wale: {payer}.' },
  smsFromNoName: { deva: 'बैंक SMS: {amount}, {date}।', roman: 'Bank SMS: {amount}, {date}.' },
  smsNotCredit: { deva: 'यह SMS पैसे आने का नहीं लगता।', roman: 'Yeh SMS paise aane ka nahi lagta.' },
  smsUnreadable: { deva: 'इस SMS में रकम समझ नहीं आई।', roman: 'Is SMS mein rakam samajh nahi aayi.' },
  smsDuplicate: { deva: 'यह SMS पहले ही लिखा जा चुका है।', roman: 'Yeh SMS pehle hi likha ja chuka hai.' },
  smsHow: {
    deva: 'बैंक का SMS कॉपी करके “बैंक SMS” में चिपकाइए, या SMS ऐप से शेयर करके मज़दूरी हिसाब चुनिए।',
    roman: 'Bank ka SMS copy karke “Bank SMS” mein chipkaiye, ya SMS app se share karke Mazdoori Hisaab chuniye.',
  },
  festival: { deva: '{wish}', roman: '{wish}' },
} satisfies Record<string, Bilingual>;

export type ReplyKey = keyof typeof HI;

// Marathi. Draft copy: have a native speaker review before the demo.
const MR: Record<ReplyKey, Bilingual> = {
  greet: { deva: 'नमस्कार {name} जी। आजचा हिशोब सांगा।', roman: 'Namaskar {name} ji. Aajcha hishob sanga.' },
  greetShort: { deva: 'नमस्कार {name} जी।', roman: 'Namaskar {name} ji.' },
  helplineSay: { deva: 'इंडिया लेबरलाइन थकीत मजुरी परत मिळवायला मदत करते। फोन मोफत आहे: {number}।', roman: 'India Labourline thakit majuri parat milvayla madat karte. Phone mofat aahe: {number}.' },
  caseIntro: { deva: 'इंडिया लेबरलाइनला फोन करून असं सांगा:', roman: 'India Labourline la phone karun asa sanga:' },
  caseName: { deva: 'माझं नाव {name}, मी रोजंदारी मजूर आहे।', roman: 'Majha naav {name}, mi rojandari majur aahe.' },
  caseWho: { deva: 'मी {contractor} ठेकेदाराकडे{place} {days} दिवस काम केलं, {from} ते {to}।', roman: 'Mi {contractor} thekedarakade{place} {days} divas kaam kela, {from} te {to}.' },
  caseOwed: { deva: '{owed} बाकी आहे, सर्वात जुनं {age} दिवसांपासून।', roman: '{owed} baaki aahe, sarvat juna {age} divasanpasun.' },
  caseBroken: { deva: 'ठेकेदाराने {count} वेळा पैसे देण्याचं वचन मोडलं।', roman: 'Thekedarane {count} vela paise denyacha vachan modla.' },
  caseCuts: { deva: 'माझ्या मजुरीतून {amount} माझ्या संमतीशिवाय कापले।', roman: 'Majhya majuritun {amount} majhya sammatishivay kaple.' },
  caseBuilder: { deva: 'साइट {builder} ची आहे।', roman: 'Site {builder} chi aahe.' },
  caseProof: { deva: 'माझ्याकडे रोजचा रेकॉर्ड आहे, आवाजात नोंदवलेला आणि सील केलेला।', roman: 'Majhyakade rojcha record aahe, aavajat nondavlela ani seal kelela.' },
  caseNumber: { deva: 'इंडिया लेबरलाइनचा नंबर: 1800 833 9020, फोन मोफत आहे।', roman: 'India Labourline cha number: 1800 833 9020, phone mofat aahe.' },
  thekaQ: { deva: '{contractor} ठेकेदार{place}: संपूर्ण कामाचा {total} चा ठेका। बरोबर आहे?', roman: '{contractor} thekedar{place}: sampurna kamacha {total} cha theka. Barobar aahe?' },
  thekaQGot: {
    deva: '{contractor} ठेकेदार{place}: संपूर्ण कामाचा {total} चा ठेका, {got} मिळाले, {left} काम पूर्ण झाल्यावर। बरोबर आहे?',
    roman: '{contractor} thekedar{place}: sampurna kamacha {total} cha theka, {got} milale, {left} kaam purna jhalyavar. Barobar aahe?',
  },
  thekaSaved: { deva: 'लिहून घेतलं। काम पूर्ण झालं की सांगा: ठेका पूर्ण झाला।', roman: 'Lihun ghetla. Kaam purna jhala ki sanga: theka purna jhala.' },
  thekaDayQ: { deva: '{date}, {contractor} ठेकेदार{place}, ठेक्याचं काम। {paid} मिळाले। बरोबर आहे?', roman: '{date}, {contractor} thekedar{place}, thekyacha kaam. {paid} milale. Barobar aahe?' },
  thekaPayQ: {
    deva: '{date}, {contractor} ठेकेदाराकडून ठेक्याचे {paid} मिळाले। आतापर्यंत {got}, {total} पैकी। बरोबर आहे?',
    roman: '{date}, {contractor} thekedarakadun thekyache {paid} milale. Aataparyant {got}, {total} paiki. Barobar aahe?',
  },
  thekaDoneQ: {
    deva: '{contractor} ठेकेदाराचा ठेका पूर्ण: एकूण {total}, {got} मिळाले, {left} बाकी। बरोबर आहे?',
    roman: '{contractor} thekedaracha theka purna: ekun {total}, {got} milale, {left} baaki. Barobar aahe?',
  },
  thekaSoFar: {
    deva: '{contractor} चा ठेका {total} चा आहे: {got} मिळाले, {left} काम पूर्ण झाल्यावर। {days} दिवस काम झालं।',
    roman: '{contractor} cha theka {total} cha aahe: {got} milale, {left} kaam purna jhalyavar. {days} divas kaam jhala.',
  },
  thekaNone: {
    deva: 'आत्ता कोणताही ठेका चालू नाही। असं सांगा: रमेशसोबत संपूर्ण काम वीस हजारांचा ठेका।',
    roman: 'Aatta konatahi theka chalu nahi. Asa sanga: Rameshsobat sampurna kaam vees hajarancha theka.',
  },
  lineTheka: { deva: '{contractor}, संपूर्ण कामाचा {total} चा ठेका', roman: '{contractor}, sampurna kamacha {total} cha theka' },
  lineThekaDay: { deva: '{date}, {contractor}, ठेक्याचं काम, {paid} मिळाले', roman: '{date}, {contractor}, thekyacha kaam, {paid} milale' },
  lineThekaDone: { deva: '{date}, {contractor}, ठेका पूर्ण, {agreed}', roman: '{date}, {contractor}, theka purna, {agreed}' },
  skillQ: {
    deva: 'एक सांगा: तुम्ही मिस्त्री (गवंडी) आहात की हेल्पर? सरकारी किमान दर त्यावरून ठरतो।',
    roman: 'Ek sanga: tumhi mistri (gavandi) aahat ki helper? Sarkari kiman dar tyavarun tharto.',
  },
  skillSaved: { deva: 'लिहून घेतलं: {skill}। आता तुमच्या प्रत्येक दिवसाची तुलना सरकारी दर {min} रोज याशी होईल।', roman: 'Lihun ghetla: {skill}. Aata tumchya pratyek divasachi tulana sarkari dar {min} roj yashi hoil.' },
  skillLater: { deva: 'ठीक आहे। कधीही सांगा: मी मिस्त्री आहे, किंवा मी हेल्पर आहे।', roman: 'Theek aahe. Kadhihi sanga: mi mistri aahe, kinva mi helper aahe.' },
  builderQ: { deva: '{contractor} ठेकेदाराची साइट {builder} ची आहे। बरोबर आहे?', roman: '{contractor} thekedarachi site {builder} chi aahe. Barobar aahe?' },
  builderSaved: {
    deva: 'लिहून घेतलं। तक्रार अर्जात हे नाव येईल: ठेकेदाराने पैसे दिले नाहीत, तर बिल्डरची जबाबदारी आहे।',
    roman: 'Lihun ghetla. Takrar arjat he naav yeil: thekedarane paise dile nahit, tar builderchi jababdari aahe.',
  },
  builderNo: { deva: 'ठीक आहे, नाही लिहिलं।', roman: 'Theek aahe, nahi lihila.' },
  builderWho: { deva: 'कोणत्या ठेकेदाराची साइट? असं सांगा: रमेशची साइट लोढा बिल्डरची आहे।', roman: 'Konatya thekedarachi site? Asa sanga: Rameshchi site Lodha builderchi aahe.' },
  caseNothing: { deva: 'आत्ता कोणत्याही ठेकेदाराकडे तुमचं काही बाकी नाही। इंडिया लेबरलाइनचा नंबर: 1800 833 9020।', roman: 'Aatta konatyahi thekedarakade tumcha kahi baaki nahi. India Labourline cha number: 1800 833 9020.' },
  greetGuided: { deva: 'नमस्कार {name} जी। आजचा हिशोब एकेक करून लिहू या।', roman: 'Namaskar {name} ji. Aajcha hishob ekek karun lihu ya.' },
  greetExample: {
    deva: 'नमस्कार {name} जी। आजचा हिशोब एकदम सांगा, जसं: {contractor} ठेकेदाराकडे काम केलं, {agreed} ठरले, 200 मिळाले।',
    roman: 'Namaskar {name} ji. Aajcha hishob ekdam sanga, jasa: {contractor} thekedarakade kaam kela, {agreed} tharle, 200 milale.',
  },
  repeatQ: { deva: 'आजही {contractor} ठेकेदाराकडे काम केलं{place}, {agreed} ठरले?', roman: 'Aajhi {contractor} thekedarakade kaam kela{place}, {agreed} tharle?' },
  repeatQNoRate: { deva: 'आजही {contractor} ठेकेदाराकडे काम केलं{place}?', roman: 'Aajhi {contractor} thekedarakade kaam kela{place}?' },
  repeatNo: { deva: 'ठीक आहे, एकेक प्रश्न विचारू या।', roman: 'Theek aahe, ekek prashna vicharu ya.' },
  greetWithDraft: { deva: 'नमस्कार {name} जी। मागच्या वेळची एक नोंद पुष्टी बाकी आहे।', roman: 'Namaskar {name} ji. Magchya velchi ek nond pushti baaki aahe.' },
  askName: { deva: 'नमस्कार! मजुरी हिशोबमध्ये स्वागत आहे। तुमचं नाव काय?', roman: 'Namaskar! Majuri Hishob madhye swagat aahe. Tumcha naav kay?' },
  nameSaved: { deva: 'धन्यवाद {name} जी। आता आजचा हिशोब एकेक करून लिहू या।', roman: 'Dhanyavaad {name} ji. Aata aajcha hishob ekek karun lihu ya.' },
  askNameAgain: { deva: 'फक्त तुमचं नाव सांगा, जसं: माझं नाव राजू आहे।', roman: 'Fakta tumcha naav sanga, jasa: majha naav Raju aahe.' },
  confirmWork: {
    deva: '{date}, {contractor} ठेकेदार, {site} साइट{extra}। {agreed} ठरले, {paid} मिळाले, {balance} बाकी। बरोबर आहे?',
    roman: '{date}, {contractor} thekedar, {site} site{extra}. {agreed} tharle, {paid} milale, {balance} baaki. Barobar aahe?',
  },
  confirmWorkNoSite: {
    deva: '{date}, {contractor} ठेकेदार{extra}। {agreed} ठरले, {paid} मिळाले, {balance} बाकी। बरोबर आहे?',
    roman: '{date}, {contractor} thekedar{extra}. {agreed} tharle, {paid} milale, {balance} baaki. Barobar aahe?',
  },
  confirmWorkMulti: {
    deva: '{days} दिवस, {from} ते {to}, {contractor} ठेकेदार{place}{extra}। रोज {agreed} ठरले, एकूण {total}। {paid} मिळाले, {balance} बाकी। बरोबर आहे?',
    roman: '{days} divas, {from} te {to}, {contractor} thekedar{place}{extra}. Roj {agreed} tharle, ekun {total}. {paid} milale, {balance} baaki. Barobar aahe?',
  },
  confirmPayment: {
    deva: '{date}, {contractor} ठेकेदाराकडून {paid} मिळाले। आता {contractor} कडे {balance} बाकी। बरोबर आहे?',
    roman: '{date}, {contractor} thekedarakadun {paid} milale. Aata {contractor} kade {balance} baaki. Barobar aahe?',
  },
  saved: { deva: 'लिहून घेतलं। {contractor} कडे एकूण {total} बाकी।', roman: 'Lihun ghetla. {contractor} kade ekun {total} baaki.' },
  savedAllPaid: { deva: 'लिहून घेतलं। {contractor} चा सगळा हिशोब पूर्ण।', roman: 'Lihun ghetla. {contractor} cha sagla hishob purna.' },
  balanceOne: { deva: '{contractor} ठेकेदाराकडे एकूण {total} बाकी आहे, {days} दिवसांचे।', roman: '{contractor} thekedarakade ekun {total} baaki aahe, {days} divasanche.' },
  balanceOneZero: { deva: '{contractor} ठेकेदाराचा सगळा हिशोब पूर्ण। काही बाकी नाही।', roman: '{contractor} thekedaracha sagla hishob purna. Kahi baaki nahi.' },
  balanceAll: { deva: 'एकूण {total} बाकी आहे। {breakdown}।', roman: 'Ekun {total} baaki aahe. {breakdown}.' },
  balanceNone: { deva: 'आत्ता काहीही बाकी नाही।', roman: 'Aatta kahihi baaki nahi.' },
  recordOne: {
    deva: '{contractor} ठेकेदाराचा रेकॉर्ड तयार केला। तुम्ही तो युनियन किंवा हेल्पलाइनला पाठवू शकता।',
    roman: '{contractor} thekedaracha record tayar kela. Tumhi to union kinva helpline la pathvu shakta.',
  },
  recordAll: {
    deva: 'तुमचा पूर्ण रेकॉर्ड तयार केला। तुम्ही तो युनियन किंवा हेल्पलाइनला पाठवू शकता।',
    roman: 'Tumcha purna record tayar kela. Tumhi to union kinva helpline la pathvu shakta.',
  },
  summary: {
    deva: '{period}: {days} दिवस काम, {earned} कमावले, {received} मिळाले। एकूण बाकी {owed}।',
    roman: '{period}: {days} divas kaam, {earned} kamavle, {received} milale. Ekun baaki {owed}.',
  },
  summaryEmpty: { deva: '{period} कोणतंही काम नोंदलेलं नाही। एकूण बाकी {owed}।', roman: '{period} konatahi kaam nondlela nahi. Ekun baaki {owed}.' },
  undoConfirm: { deva: 'शेवटची नोंद: {what}। काढून टाकू?', roman: 'Shevatchi nond: {what}. Kadhun taku?' },
  undoDone: { deva: 'काढून टाकली। {contractor} कडे एकूण {total} बाकी।', roman: 'Kadhun takli. {contractor} kade ekun {total} baaki.' },
  undoKept: { deva: 'ठीक आहे, नोंद ठेवली आहे।', roman: 'Theek aahe, nond thevli aahe.' },
  undoNothing: { deva: 'काढण्यासाठी कोणतीही नोंद नाही।', roman: 'Kadhnyasathi konatihi nond nahi.' },
  noise: { deva: 'आवाज स्पष्ट आला नाही, पुन्हा एकदा सांगा।', roman: 'Awaaj spashta aala nahi, punha ekda sanga.' },
  slotIntro: { deva: 'काही हरकत नाही, एकेक प्रश्न विचारू या।', roman: 'Kahi harkat nahi, ekek prashna vicharu ya.' },
  askContractor: { deva: 'कोणत्या ठेकेदाराकडे काम केलं?', roman: 'Konatya thekedarakade kaam kela?' },
  askContractorPayment: { deva: 'कोणत्या ठेकेदाराने पैसे दिले?', roman: 'Konatya thekedarane paise dile?' },
  askAgreed: { deva: 'किती पैसे ठरले?', roman: 'Kiti paise tharle?' },
  askPaid: { deva: 'किती पैसे मिळाले? काही नाही मिळाले तर "नाही" सांगा।', roman: 'Kiti paise milale? Kahi nahi milale tar "nahi" sanga.' },
  askPaymentAmount: { deva: 'किती पैसे मिळाले?', roman: 'Kiti paise milale?' },
  askWhatWrong: { deva: 'काय चुकलं? असं सांगा: 650 नाही 600।', roman: 'Kay chukla? Asa sanga: 650 nahi 600.' },
  confirmYesNo: { deva: 'हो किंवा नाही सांगा। बरोबर आहे?', roman: 'Ho kinva nahi sanga. Barobar aahe?' },
  fuzzyContractor: { deva: '{site} चे {contractor} ठेकेदार का?', roman: '{site} che {contractor} thekedar ka?' },
  fuzzyContractorNoSite: { deva: '{contractor} ठेकेदार का? बरोबर आहे?', roman: '{contractor} thekedar ka? Barobar aahe?' },
  newContractor: { deva: 'नवीन ठेकेदार: {contractor}। बरोबर आहे?', roman: 'Navin thekedar: {contractor}. Barobar aahe?' },
  suspiciousPaid: { deva: '{agreed} ठरले आणि {paid} मिळाले? बरोबर आहे?', roman: '{agreed} tharle ani {paid} milale? Barobar aahe?' },
  suspiciousHigh: { deva: '{agreed} ठरले? हे नेहमीपेक्षा खूप जास्त आहे। बरोबर आहे?', roman: '{agreed} tharle? He nehmipeksha khup jaast aahe. Barobar aahe?' },
  suspiciousLow: { deva: 'फक्त {agreed}? बरोबर आहे?', roman: 'Fakta {agreed}? Barobar aahe?' },
  discarded: { deva: 'ठीक आहे, ही नोंद काढून टाकली। पुन्हा सांगा।', roman: 'Theek aahe, hi nond kadhun takli. Punha sanga.' },
  silenceNudge: { deva: 'मी ऐकत आहे, सांगा।', roman: 'Mi aikat aahe, sanga.' },
  silenceEnd: { deva: 'पुन्हा कॉल करा। नमस्कार।', roman: 'Punha call kara. Namaskar.' },
  draftKept: { deva: 'अपूर्ण नोंद ठेवली आहे, पुढच्या वेळी विचारेन।', roman: 'Apurna nond thevli aahe, pudhchya veli vicharen.' },
  help: { deva: 'तुम्ही सांगू शकता: आजचं काम, किती बाकी, किंवा रेकॉर्ड बनवा। सगळं जाणून घेण्यासाठी सांगा: मदत।', roman: 'Tumhi sangu shakta: aajcha kaam, kiti baaki, kinva record banva. Sagla janun ghenyasathi sanga: madat.' },
  noContractors: { deva: 'अजून कोणताही ठेकेदार नाही। आधी आजचं काम सांगा।', roman: 'Ajun konatahi thekedar nahi. Aadhi aajcha kaam sanga.' },
  unknownContractor: { deva: '{contractor} नावाचा ठेकेदार सापडला नाही।', roman: '{contractor} navacha thekedar sapadla nahi.' },
  nudgeOverdue: { deva: 'एक आठवण: {contractor} कडे {total} {days} दिवसांपासून बाकी आहे।', roman: 'Ek aathvan: {contractor} kade {total} {days} divasanpasun baaki aahe.' },
  complaintMade: {
    deva: '{contractor} ठेकेदाराविरुद्ध तक्रार अर्ज तयार केला। त्यावर सही किंवा अंगठा करून युनियन किंवा कामगार कार्यालयात द्या।',
    roman: '{contractor} thekedaraviruddha takrar arja tayar kela. Tyavar sahi kinva angatha karun union kinva kamgar karyalayat dya.',
  },
  complaintNothing: { deva: '{contractor} कडे काही बाकी नाही, तक्रारीची गरज नाही।', roman: '{contractor} kade kahi baaki nahi, takrarichi garaj nahi.' },
  askPin: { deva: 'नमस्कार {name} जी। तुमचा चार अंकी पिन सांगा।', roman: 'Namaskar {name} ji. Tumcha chaar anki PIN sanga.' },
  pinWrong: { deva: 'पिन चुकीचा आहे। पुन्हा सांगा।', roman: 'PIN chukicha aahe. Punha sanga.' },
  pinLocked: { deva: 'अनेकदा चुकीचा पिन। थोड्या वेळाने कॉल करा।', roman: 'Anekda chukicha PIN. Thodya velane call kara.' },
  askNewPin: { deva: 'नवीन चार अंकी पिन सांगा। तो कोणालाही सांगू नका।', roman: 'Navin chaar anki PIN sanga. To konalahi sangu naka.' },
  askPinAgain: { deva: 'खात्री करण्यासाठी तोच पिन पुन्हा सांगा।', roman: 'Khatri karnyasathi toch PIN punha sanga.' },
  pinMismatch: { deva: 'दोन्ही पिन वेगळे आहेत। नवीन पिन पुन्हा सांगा।', roman: 'Donhi PIN vegle aahet. Navin PIN punha sanga.' },
  pinSet: { deva: 'पिन लावला। पुढच्या कॉलवर हाच पिन विचारला जाईल।', roman: 'PIN lavla. Pudhchya callvar hach PIN vicharla jail.' },
  pinBadFormat: { deva: 'चार अंक सांगा, जसं: चार सात दोन एक।', roman: 'Chaar ank sanga, jasa: chaar saat don ek.' },
  workDaysEnough: {
    deva: 'मागच्या 12 महिन्यांत {days} दिवस काम नोंदलं आहे। कल्याण मंडळाचे 90 दिवस पूर्ण। प्रमाणपत्र तयार केलं।',
    roman: 'Magchya 12 mahinyant {days} divas kaam nondla aahe. Kalyan mandalache 90 divas purna. Pramanpatra tayar kela.',
  },
  workDaysShort: {
    deva: 'मागच्या 12 महिन्यांत {days} दिवस काम नोंदलं आहे। 90 दिवसांसाठी अजून {left} दिवस हवेत।',
    roman: 'Magchya 12 mahinyant {days} divas kaam nondla aahe. 90 divasansathi ajun {left} divas havet.',
  },
  corroborated: {
    deva: 'याच दिवशी याच साइटवर {count} सहकाऱ्यांनीही काम नोंदवलं आहे। तुमचा रेकॉर्ड अधिक पक्का झाला।',
    roman: 'Yach divashi yach sitevar {count} sahakaryannihi kaam nondavla aahe. Tumcha record adhik pakka jhala.',
  },
  unionShareOn: {
    deva: 'ठीक आहे, तुमचा रेकॉर्ड युनियनसोबत शेअर होईल। ठेकेदाराला काहीही पाठवलं जाणार नाही।',
    roman: 'Theek aahe, tumcha record unionsobat share hoil. Thekedarala kahihi pathavla janar nahi.',
  },
  unionShareOff: { deva: 'ठीक आहे, युनियनसोबत शेअर करणं बंद केलं।', roman: 'Theek aahe, unionsobat share karna band kela.' },
  unionNone: { deva: 'तुम्ही अजून कोणत्याही युनियनशी जोडलेले नाही।', roman: 'Tumhi ajun konatyahi unionshi jodlele nahi.' },
  confirmAdvance: {
    deva: '{date}, {contractor} ठेकेदाराकडून {paid} उचल घेतली। पुढच्या मजुरीतून कापली जाईल। बरोबर आहे?',
    roman: '{date}, {contractor} thekedarakadun {paid} uchal ghetli. Pudhchya majuritun kapli jail. Barobar aahe?',
  },
  advanceOutstanding: {
    deva: 'लिहून घेतलं। {contractor} ची {total} उचल तुमच्याकडे बाकी आहे, पुढच्या मजुरीतून कापली जाईल।',
    roman: 'Lihun ghetla. {contractor} chi {total} uchal tumchyakade baaki aahe, pudhchya majuritun kapli jail.',
  },
  balanceAdvance: { deva: '{contractor} ठेकेदाराची {total} उचल तुमच्याकडे बाकी आहे।', roman: '{contractor} thekedarachi {total} uchal tumchyakade baaki aahe.' },
  confirmPromise: { deva: '{contractor} ठेकेदाराने {due} पर्यंत {amount} देण्याचं वचन दिलं। बरोबर आहे?', roman: '{contractor} thekedarane {due} paryant {amount} denyacha vachan dila. Barobar aahe?' },
  confirmPromiseNoAmount: { deva: '{contractor} ठेकेदाराने {due} पर्यंत पैसे देण्याचं वचन दिलं। बरोबर आहे?', roman: '{contractor} thekedarane {due} paryant paise denyacha vachan dila. Barobar aahe?' },
  promiseSaved: { deva: 'लिहून घेतलं। वचनाचा दिवस आला की पैसे मिळाले का ते विचारू।', roman: 'Lihun ghetla. Vachanacha divas aala ki paise milale ka te vicharu.' },
  askDueDate: { deva: 'कधी देणार म्हणाले? जसं: शनिवार, किंवा 5 तारीख।', roman: 'Kadhi denar mhanale? Jasa: shanivar, kinva 5 tarikh.' },
  askContractorPromise: { deva: 'कोणत्या ठेकेदाराने वचन दिलं?', roman: 'Konatya thekedarane vachan dila?' },
  promiseDue: { deva: '{contractor} ठेकेदाराने {due} पर्यंत {amount} देण्याचं वचन दिलं होतं। पैसे मिळाले का?', roman: '{contractor} thekedarane {due} paryant {amount} denyacha vachan dila hota. Paise milale ka?' },
  promiseDueNoAmount: { deva: '{contractor} ठेकेदाराने {due} पर्यंत पैसे देण्याचं वचन दिलं होतं। पैसे मिळाले का?', roman: '{contractor} thekedarane {due} paryant paise denyacha vachan dila hota. Paise milale ka?' },
  promiseBroken: { deva: 'ठीक आहे, वचन मोडलं असं लिहून घेतलं। हे तक्रार अर्जातही येईल।', roman: 'Theek aahe, vachan modla asa lihun ghetla. He takrar arjathi yeil.' },
  confirmDeduction: { deva: '{date}, {contractor} ठेकेदाराने {amount} कापले। बरोबर आहे?', roman: '{date}, {contractor} thekedarane {amount} kaple. Barobar aahe?' },
  deductionSaved: {
    deva: 'लिहून घेतलं। ही कपात वादात नोंदली आहे, बाकीतून कमी केली नाही। तक्रारीत येईल।',
    roman: 'Lihun ghetla. Hi kapat vadat nondli aahe, baakitun kami keli nahi. Takrarit yeil.',
  },
  askDeductionAmount: { deva: 'किती पैसे कापले?', roman: 'Kiti paise kaple?' },
  askContractorDeduction: { deva: 'कोणत्या ठेकेदाराने पैसे कापले?', roman: 'Konatya thekedarane paise kaple?' },
  confirmIncident: { deva: '{date}, {contractor} ठेकेदार, {site} साइटवर दुखापत झाली। बरोबर आहे?', roman: '{date}, {contractor} thekedar, {site} sitevar dukhapat jhali. Barobar aahe?' },
  confirmIncidentNoSite: { deva: '{date}, {contractor} ठेकेदाराच्या कामावर दुखापत झाली। बरोबर आहे?', roman: '{date}, {contractor} thekedarachya kamavar dukhapat jhali. Barobar aahe?' },
  incidentSaved: {
    deva: 'लिहून घेतलं। काळजी घ्या। डॉक्टरची चिठ्ठी आणि औषधांची बिलं जपून ठेवा।',
    roman: 'Lihun ghetla. Kaalji ghya. Doctorchi chitthi ani aushadhanchi bila japun theva.',
  },
  askContractorIncident: { deva: 'कोणत्या ठेकेदाराच्या कामावर दुखापत झाली?', roman: 'Konatya thekedarachya kamavar dukhapat jhali?' },
  noWorkSaved: { deva: 'ठीक आहे, {date} काम मिळालं नाही असं लिहून घेतलं। चूक असेल तर काढून टाका सांगा।', roman: 'Theek aahe, {date} kaam milala nahi asa lihun ghetla. Chuk asel tar kadhun taka sanga.' },
  whereWorked: { deva: '{date} तुम्ही {contractor} ठेकेदाराकडे काम केलं।', roman: '{date} tumhi {contractor} thekedarakade kaam kela.' },
  whereWorkedSite: { deva: '{date} तुम्ही {site} साइटवर {contractor} ठेकेदाराकडे काम केलं।', roman: '{date} tumhi {site} sitevar {contractor} thekedarakade kaam kela.' },
  whereNoWork: { deva: '{date} काम मिळालं नव्हतं।', roman: '{date} kaam milala navhta.' },
  whereNone: { deva: '{date} कोणतंही काम नोंदलेलं नाही।', roman: '{date} konatahi kaam nondlela nahi.' },
  lastPayment: { deva: '{contractor} ठेकेदाराने शेवटचे पैसे {date} दिले, {paid}।', roman: '{contractor} thekedarane shevatche paise {date} dile, {paid}.' },
  lastPaymentAll: { deva: 'शेवटचे पैसे {date} {contractor} ठेकेदाराकडून मिळाले, {paid}।', roman: 'Shevatche paise {date} {contractor} thekedarakadun milale, {paid}.' },
  lastPaymentNone: { deva: '{contractor} ठेकेदाराकडून अजून कोणतेही पैसे नोंदलेले नाहीत।', roman: '{contractor} thekedarakadun ajun konatehi paise nondlele nahit.' },
  lastPaymentNoneAll: { deva: 'अजून कोणतेही पैसे मिळाल्याची नोंद नाही।', roman: 'Ajun konatehi paise milalyachi nond nahi.' },
  contractorDays: { deva: '{contractor} ठेकेदाराकडे एकूण {days} दिवस काम नोंदलं आहे।', roman: '{contractor} thekedarakade ekun {days} divas kaam nondla aahe.' },
  readEntriesIntro: { deva: 'शेवटच्या {count} नोंदी ऐका।', roman: 'Shevatchya {count} nondi aika.' },
  readEntriesDay: { deva: '{date}: {count} नोंदी।', roman: '{date}: {count} nondi.' },
  readEntriesNone: { deva: 'कोणतीही नोंद नाही।', roman: 'Konatihi nond nahi.' },
  lineWork: { deva: '{date}, {contractor}, {agreed} ठरले, {paid} मिळाले', roman: '{date}, {contractor}, {agreed} tharle, {paid} milale' },
  linePayment: { deva: '{date}, {contractor} कडून {paid} मिळाले', roman: '{date}, {contractor} kadun {paid} milale' },
  lineAdvance: { deva: '{date}, {contractor} कडून {paid} उचल', roman: '{date}, {contractor} kadun {paid} uchal' },
  linePromise: { deva: '{contractor} चं {due} पर्यंत देण्याचं वचन', roman: '{contractor} cha {due} paryant denyacha vachan' },
  lineBroken: { deva: '{date}, {contractor} चं वचन मोडलं', roman: '{date}, {contractor} cha vachan modla' },
  lineDeduction: { deva: '{date}, {contractor} ने {amount} कापले', roman: '{date}, {contractor} ne {amount} kaple' },
  lineIncident: { deva: '{date}, {contractor} च्या कामावर दुखापत', roman: '{date}, {contractor} chya kamavar dukhapat' },
  lineComplaintFiled: { deva: '{date}, {contractor} ची तक्रार दिली', roman: '{date}, {contractor} chi takrar dili' },
  lineHearing: { deva: '{contractor} च्या प्रकरणाची सुनावणी {due}', roman: '{contractor} chya prakaranachi sunavani {due}' },
  lineComplaintClosed: { deva: '{date}, {contractor} ची तक्रार बंद', roman: '{date}, {contractor} chi takrar band' },
  lineNoWork: { deva: '{date}, काम मिळालं नाही', roman: '{date}, kaam milala nahi' },
  undoDoneNote: { deva: 'काढून टाकली।', roman: 'Kadhun takli.' },
  langSwitched: { deva: 'ठीक आहे, आता मी मराठीत बोलेन।', roman: 'Theek aahe, aata mi Marathit bolen.' },
  helpFull: {
    deva: 'तुम्ही सांगू शकता: आजचं काम आणि पैसे, उचल, कपात, ठेकेदाराचं वचन, दुखापत, किंवा काम मिळालं नाही। विचारू शकता: किती बाकी, काल कुठे काम केलं, शेवटचे पैसे केव्हा मिळाले, मागच्या नोंदी ऐकवा। आणि: काढून टाका, तक्रार बनवा, रेकॉर्ड बनवा, हिंदीत बोला।',
    roman: 'Tumhi sangu shakta: aajcha kaam ani paise, uchal, kapat, thekedaracha vachan, dukhapat, kinva kaam milala nahi. Vicharu shakta: kiti baaki, kaal kuthe kaam kela, shevatche paise kevha milale, magchya nondi aikva. Ani: kadhun taka, takrar banva, record banva, Hindit bola.',
  },
  confirmFix: { deva: '{what}। यात {from} ऐवजी {to} करू का?', roman: '{what}. Yat {from} aivaji {to} karu ka?' },
  fixDone: {
    deva: 'दुरुस्त केलं। जुनी नोंद रेकॉर्डमध्ये खोडलेली दिसेल। {contractor} कडे एकूण {total} बाकी।',
    roman: 'Durust kela. Juni nond recordmadhye khodleli disel. {contractor} kade ekun {total} baaki.',
  },
  fixKept: { deva: 'ठीक आहे, बदललं नाही।', roman: 'Theek aahe, badalla nahi.' },
  fixNotFound: {
    deva: 'ती नोंद सापडली नाही। तारीख आणि रक्कम सांगा, जसं: कालचे 650 नाही 600 होते।',
    roman: 'Ti nond sapadli nahi. Tarikh ani rakkam sanga, jasa: kaalche 650 nahi 600 hote.',
  },
  checkWho: { deva: 'कोणत्या ठेकेदाराबद्दल विचारायचं आहे?', roman: 'Konatya thekedarabaddal vicharaycha aahe?' },
  checkWarn: {
    deva: '{contractor} कडे {workers} सहकाऱ्यांनी काम केलं। त्यापैकी {owedWorkers} जणांचे {owed} बाकी आहेत, सर्वात जुने {days} दिवसांपासून।{extra} सावध राहा, आधी पैशांचं पक्कं करून घ्या।',
    roman: '{contractor} kade {workers} sahakaryanni kaam kela. Tyapaiki {owedWorkers} jananche {owed} baaki aahet, sarvat june {days} divasanpasun.{extra} Savadh raha, aadhi paishancha pakka karun ghya.',
  },
  checkOwed: {
    deva: '{contractor} कडे {workers} सहकाऱ्यांनी काम केलं। त्यापैकी {owedWorkers} जणांचे {owed} अजून बाकी आहेत, पण जुने नाहीत।{extra}',
    roman: '{contractor} kade {workers} sahakaryanni kaam kela. Tyapaiki {owedWorkers} jananche {owed} ajun baaki aahet, pan june nahit.{extra}',
  },
  checkGood: {
    deva: '{contractor} कडे {workers} सहकाऱ्यांनी काम केलं। सगळ्यांना पैसे मिळाले, कोणतीही तक्रार नाही।{extra}',
    roman: '{contractor} kade {workers} sahakaryanni kaam kela. Saglyanna paise milale, konatihi takrar nahi.{extra}',
  },
  checkUnknown: {
    deva: '{contractor} बद्दल अजून पुरेशी माहिती नाही। काम केलं तर रोज हिशोब नोंदवा।',
    roman: '{contractor} baddal ajun pureshi mahiti nahi. Kaam kela tar roj hishob nondva.',
  },
  rateAt: {
    deva: 'मागच्या 7 दिवसांत {site} मध्ये {workers} सहकाऱ्यांना रोज {min} ते {max} मिळाले, साधारण {typical}।',
    roman: 'Magchya 7 divasant {site} madhye {workers} sahakaryanna roj {min} te {max} milale, sadharan {typical}.',
  },
  rateAll: {
    deva: 'मागच्या 7 दिवसांत {workers} सहकाऱ्यांना रोज {min} ते {max} मिळाले, साधारण {typical}।',
    roman: 'Magchya 7 divasant {workers} sahakaryanna roj {min} te {max} milale, sadharan {typical}.',
  },
  rateNoneAt: { deva: '{site} मध्ये अजून पुरेशा सहकाऱ्यांचा हिशोब नाही, म्हणून भाव सांगता येत नाही।', roman: '{site} madhye ajun pureshya sahakaryancha hishob nahi, mhanun bhav sangta yet nahi.' },
  rateNone: { deva: 'अजून पुरेशा सहकाऱ्यांचा हिशोब नाही, म्हणून भाव सांगता येत नाही।', roman: 'Ajun pureshya sahakaryancha hishob nahi, mhanun bhav sangta yet nahi.' },
  rateYours: { deva: 'तुम्हाला शेवटी {yours} मिळाले होते।', roman: 'Tumhala shevati {yours} milale hote.' },
  rateYoursLow: { deva: 'तुम्हाला शेवटी {yours} मिळाले होते, हे कमी आहे। पुढच्या वेळी {typical} मागा।', roman: 'Tumhala shevati {yours} milale hote, he kami aahe. Pudhchya veli {typical} maga.' },
  minWage: {
    deva: 'सरकारी किमान मजुरी साधारण {min} रोज आहे। या महिन्यात {days} दिवस तुम्हाला त्यापेक्षा कमी मिळालं, एकूण {gap} चा फरक।',
    roman: 'Sarkari kiman majuri sadharan {min} roj aahe. Ya mahinyat {days} divas tumhala tyapeksha kami milala, ekun {gap} cha pharak.',
  },
  minWageOk: { deva: 'सरकारी किमान मजुरी साधारण {min} रोज आहे। या महिन्यात तुम्हाला त्यापेक्षा कमी मिळालं नाही।', roman: 'Sarkari kiman majuri sadharan {min} roj aahe. Ya mahinyat tumhala tyapeksha kami milala nahi.' },
  belowMinWage: { deva: 'लक्षात ठेवा, सरकारी किमान साधारण {min} रोज आहे। हे {gap} कमी आहे।', roman: 'Lakshat theva, sarkari kiman sadharan {min} roj aahe. He {gap} kami aahe.' },
  homeNoteMade: { deva: 'घरच्यांसाठी या आठवड्याचा हिशोब तयार आहे। शेअर दाबून व्हॉट्सॲपवर पाठवा।', roman: 'Gharchyansathi ya aathavdyacha hishob tayar aahe. Share dabun WhatsAppvar pathva.' },
  witnessNoEntry: { deva: 'साक्षीसाठी कामाची कोणतीही नोंद सापडली नाही।', roman: 'Sakshisathi kamachi konatihi nond sapadli nahi.' },
  witnessAsked: {
    deva: 'ठीक आहे, {name} यांना त्यांच्या पुढच्या कॉलवर विचारलं जाईल। हो म्हटल्यावर तुमचा {date} चा दिवस अधिक पक्का होईल।',
    roman: 'Theek aahe, {name} yanna tyanchya pudhchya callvar vicharla jail. Ho mhatlyavar tumcha {date} cha divas adhik pakka hoil.',
  },
  witnessUnknown: { deva: '{name} नावाचे सहकारी युनियनमध्ये सापडले नाहीत।', roman: '{name} navache sahakari unionmadhye sapadle nahit.' },
  witnessQ: {
    deva: '{from} म्हणतात की {date} तुम्ही {site} साइटवर {contractor} ठेकेदाराकडे त्यांच्यासोबत होता। बरोबर आहे?',
    roman: '{from} mhantat ki {date} tumhi {site} sitevar {contractor} thekedarakade tyanchyasobat hota. Barobar aahe?',
  },
  witnessQNoSite: {
    deva: '{from} म्हणतात की {date} तुम्ही {contractor} ठेकेदाराकडे त्यांच्यासोबत होता। बरोबर आहे?',
    roman: '{from} mhantat ki {date} tumhi {contractor} thekedarakade tyanchyasobat hota. Barobar aahe?',
  },
  witnessYes: { deva: 'धन्यवाद। {from} यांचा तो दिवस अधिक पक्का झाला।', roman: 'Dhanyavaad. {from} yancha to divas adhik pakka jhala.' },
  witnessNo: { deva: 'ठीक आहे, तुम्ही सोबत नव्हता असं लिहून घेतलं।', roman: 'Theek aahe, tumhi sobat navhta asa lihun ghetla.' },
  schemesEligible: {
    deva: 'तुमचे {days} दिवस काम नोंदलं आहे, 90 ची अट पूर्ण। मंडळात नोंदणी केल्यावर ही मदत मिळू शकते: मुलांचं शिक्षण, अपघातात मदत, आणि पहिल्या लग्नासाठी ₹30,000। युनियनसोबत फॉर्म V, आधार आणि हे प्रमाणपत्र घेऊन जा।',
    roman: 'Tumche {days} divas kaam nondla aahe, 90 chi at purna. Mandalat nondani kelyavar hi madat milu shakte: mulancha shikshan, apghatat madat, ani pahilya lagnasathi ₹30,000. Unionsobat Form V, Aadhaar ani he pramanpatra gheun ja.',
  },
  schemesShort: {
    deva: 'मंडळाच्या योजनांसाठी 12 महिन्यांत 90 दिवस काम हवं। तुमचे {days} आहेत, अजून {left} हवेत। रोज हिशोब नोंदवत राहा।',
    roman: 'Mandalachya yojanansathi 12 mahinyant 90 divas kaam hava. Tumche {days} aahet, ajun {left} havet. Roj hishob nondvat raha.',
  },
  escalate15: { deva: '{contractor} कडे {total} {days} दिवसांपासून बाकी आहे। तक्रार अर्ज बनवू का?', roman: '{contractor} kade {total} {days} divasanpasun baaki aahe. Takrar arja banvu ka?' },
  escalate30: {
    deva: '{contractor} कडे {total} {days} दिवसांपासून बाकी आहे, एक महिन्याहून जास्त। कामगार कार्यालयासाठी पूर्ण फाइल बनवू का?',
    roman: '{contractor} kade {total} {days} divasanpasun baaki aahe, ek mahinyahun jaast. Kamgar karyalayasathi purna file banvu ka?',
  },
  escalateLater: { deva: 'ठीक आहे। हवं तेव्हा सांगा: तक्रार बनवा।', roman: 'Theek aahe. Hava tevha sanga: takrar banva.' },
  claimMade: {
    deva: 'कामगार कार्यालयासाठी पूर्ण फाइल तयार आहे: रोजचा हिशोब, मोडलेली वचनं, कपात, सहकाऱ्यांची साक्ष आणि सरकारी दराशी फरक। युनियनसोबत घेऊन जा। थकीत मजुरी परत मिळवायला इंडिया लेबरलाइन मदत करते, फोन मोफत आहे: 1800 833 9020।',
    roman: 'Kamgar karyalayasathi purna file tayar aahe: rojcha hishob, modleli vachana, kapat, sahakaryanchi saksha ani sarkari darashi pharak. Unionsobat gheun ja. Thakit majuri parat milvayla India Labourline madat karte, phone mofat aahe: 1800 833 9020.',
  },
  collectiveQ: {
    deva: '{contractor} कडे तुमच्यासारख्या {count} सहकाऱ्यांचे पैसे अडकले आहेत। सगळे मिळून युनियनकडून एकत्र तक्रार करू या का? जेव्हा {needed} जण हो म्हणतील, तेव्हाच तक्रार जाईल।',
    roman: '{contractor} kade tumchyasarkhya {count} sahakaryanche paise adakle aahet. Sagle milun unionkadun ekatra takrar karu ya ka? Jevha {needed} jan ho mhantil, tevhach takrar jail.',
  },
  collectiveYes: {
    deva: 'ठीक आहे। जेव्हा {needed} जण हो म्हणतील, तेव्हाच युनियन सगळ्यांच्या वतीने एकत्र तक्रार करेल। तोपर्यंत काहीही पाठवलं जाणार नाही।',
    roman: 'Theek aahe. Jevha {needed} jan ho mhantil, tevhach union saglyanchya vatine ekatra takrar karel. Toparyant kahihi pathavla janar nahi.',
  },
  collectiveNo: { deva: 'ठीक आहे, तुमची इच्छा।', roman: 'Theek aahe, tumchi ichchha.' },
  askScript: {
    deva: 'असं सांगा: “{contractor} जी, माझे {days} दिवसांचे {total} बाकी आहेत, {since} पासून. माझ्याकडे रोजचा हिशोब लिहिलेला आहे. कधीपर्यंत द्याल? एक पक्की तारीख सांगा.” ते जो दिवस सांगतील, तो मला सांगा, मी आठवण करून देईन।',
    roman: 'Asa sanga: “{contractor} ji, majhe {days} divasanche {total} baaki aahet, {since} pasun. Majhyakade rojcha hishob lihilela aahe. Kadhiparyant dyal? Ek pakki tarikh sanga.” Te jo divas sangtil, to mala sanga, mi aathvan karun deen.',
  },
  scriptNothing: { deva: '{contractor} कडे काही बाकी नाही।', roman: '{contractor} kade kahi baaki nahi.' },
  paydayKnown: {
    deva: '{contractor} साधारणपणे {weekday} ला पैसे देतात: मागच्या {of} वेळांपैकी {times} वेळा।',
    roman: '{contractor} sadharanpane {weekday} la paise detat: magchya {of} velanpaiki {times} vela.',
  },
  paydayUnknown: { deva: '{contractor} पैसे देण्याचा पक्का दिवस अजून दिसला नाही।', roman: '{contractor} paise denyacha pakka divas ajun disla nahi.' },
  paydayToday: {
    deva: 'आज {weekday} आहे। {contractor} साधारणपणे आज पैसे देतात, आणि {total} बाकी आहे। आज मागून घ्या।',
    roman: 'Aaj {weekday} aahe. {contractor} sadharanpane aaj paise detat, ani {total} baaki aahe. Aaj magun ghya.',
  },
  paydayTomorrow: {
    deva: 'उद्या {weekday} आहे। {contractor} साधारणपणे {weekday} ला पैसे देतात, आणि {total} बाकी आहे। उद्या मागून घ्या।',
    roman: 'Udya {weekday} aahe. {contractor} sadharanpane {weekday} la paise detat, ani {total} baaki aahe. Udya magun ghya.',
  },
  crewQ: {
    deva: '{from} यांनी नोंदवलं आहे की {date} तुम्ही {site} साइटवर {contractor} ठेकेदाराकडे होता, {agreed} ठरले। तुमच्या डायरीत लिहू का?',
    roman: '{from} yanni nondavla aahe ki {date} tumhi {site} sitevar {contractor} thekedarakade hota, {agreed} tharle. Tumchya diaryt lihu ka?',
  },
  crewQNoSite: {
    deva: '{from} यांनी नोंदवलं आहे की {date} तुम्ही {contractor} ठेकेदाराकडे होता, {agreed} ठरले। तुमच्या डायरीत लिहू का?',
    roman: '{from} yanni nondavla aahe ki {date} tumhi {contractor} thekedarakade hota, {agreed} tharle. Tumchya diaryt lihu ka?',
  },
  crewNo: { deva: 'ठीक आहे, लिहिलं नाही।', roman: 'Theek aahe, lihila nahi.' },
  crewAlready: { deva: 'हा दिवस तुमच्या डायरीत आधीच लिहिलेला आहे।', roman: 'Ha divas tumchya diaryt aadhich lihilela aahe.' },
  crewAsked: { deva: '{names} यांच्या डायरीतही हा दिवस जाईल, त्यांच्या पुढच्या कॉलवर विचारून।', roman: '{names} yanchya diarytahi ha divas jail, tyanchya pudhchya callvar vicharun.' },
  crewMissing: { deva: '{names} युनियनमध्ये सापडले नाहीत।', roman: '{names} unionmadhye sapadle nahit.' },
  linePhoto: { deva: '{date}, फोटो पुरावा', roman: '{date}, photo purava' },
  chaiLine: { deva: 'हक्काची गोष्ट, चहासोबत: {line}', roman: 'Hakkachi goshta, chahasobat: {line}' },
  confirmPaymentBank: {
    deva: 'बँक SMS नुसार: {date}, {contractor} ठेकेदाराकडून {paid} मिळाले। आता {contractor} कडे {balance} बाकी। बरोबर आहे?',
    roman: 'Bank SMS nusar: {date}, {contractor} thekedarakadun {paid} milale. Aata {contractor} kade {balance} baaki. Barobar aahe?',
  },
  peshgiStuck: {
    deva: '{contractor} ठेकेदाराकडून {since} {advance} उचल घेतली होती। त्यानंतर {days} दिवस काम केलं, तरी {debt} बाकीच आहे, उचल कमी झाली नाही। या उचलीमुळे तुम्ही त्यांचं काम सोडू शकत नाही का?',
    roman: '{contractor} thekedarakadun {since} {advance} uchal ghetli hoti. Tyanantar {days} divas kaam kela, tari {debt} baakich aahe, uchal kami jhali nahi. Ya uchalimule tumhi tyancha kaam sodu shakat nahi ka?',
  },
  peshgiBonded: {
    deva: 'तर ही वेठबिगारी असू शकते, जी 1976 च्या वेठबिगारी निर्मूलन कायद्यानुसार बेकायदेशीर आहे। हे सिद्ध झाल्यास कायदा असं कर्ज रद्द मानतो। कामगार कार्यालयाची फाइल तयार केली आहे, त्यात तुमच्या प्रत्येक दिवसाची नोंद आहे। ती युनियन किंवा कामगार कार्यालयात दाखवा।',
    roman: 'Tar hi vethbigari asu shakte, ji 1976 chya Vethbigari Nirmulan kaydyanusar bekaydeshir aahe. He siddha jhalyas kayda asa karz radd manto. Kamgar karyalayachi file tayar keli aahe, tyat tumchya pratyek divasachi nond aahe. Ti union kinva kamgar karyalayat dakhva.',
  },
  peshgiNo: { deva: 'ठीक आहे। उचल मजुरीतून कापली गेली पाहिजे; रोज सांगत राहा, नोंद तुमच्याकडे आहे।', roman: 'Theek aahe. Uchal majuritun kapli geli pahije; roj sangat raha, nond tumchyakade aahe.' },
  peshgiOvercut: {
    deva: '{contractor} ठेकेदाराने {advance} उचल दिली होती, पण आतापर्यंत {cut} कापले, म्हणजे {extra} जास्त। कामगार कार्यालयाची फाइल बनवू का?',
    roman: '{contractor} thekedarane {advance} uchal dili hoti, pan aataparyant {cut} kaple, mhanje {extra} jaast. Kamgar karyalayachi file banvu ka?',
  },
  peshgiOvercutYes: { deva: 'फाइल तयार केली आहे; जास्त कापलेले पैसे त्यात नोंदले आहेत। ती युनियन किंवा कामगार कार्यालयात दाखवा।', roman: 'File tayar keli aahe; jaast kaplele paise tyat nondle aahet. Ti union kinva kamgar karyalayat dakhva.' },
  goalSet: { deva: 'लिहून घेतलं: {target}{amount} वाचवायचे आहेत।', roman: 'Lihun ghetla: {target}{amount} vachvayche aahet.' },
  goalPace: { deva: 'म्हणजे {days} दिवसांत रोज सुमारे {perDay}।', roman: 'Mhanje {days} divasant roj sumare {perDay}.' },
  goalTip: { deva: 'बचतीत पैसे टाकले की सांगा: आज 200 वाचवले।', roman: 'Bachatit paise takle ki sanga: aaj 200 vachavle.' },
  goalHow: { deva: 'किती वाचवायचे आहेत? जसं: दिवाळीपर्यंत 5000 वाचवायचे आहेत।', roman: 'Kiti vachvayche aahet? Jasa: Diwaliparyant 5000 vachvayche aahet.' },
  savedMoney: { deva: 'छान! बचतीत {amount} टाकले, आता {saved} जमा आहेत। चूक असेल तर काढून टाका सांगा।', roman: 'Chhan! Bachatit {amount} takle, aata {saved} jama aahet. Chuk asel tar kadhun taka sanga.' },
  withdrawn: { deva: 'लिहून घेतलं: बचतीतून {amount} काढले, आता {saved} उरले।', roman: 'Lihun ghetla: bachatitun {amount} kadhle, aata {saved} urle.' },
  savingTooMuch: { deva: 'बचतीत आत्ता फक्त {saved} आहेत।', roman: 'Bachatit aatta fakta {saved} aahet.' },
  goalLeft: { deva: '{forWhat}अजून {left} हवेत।', roman: '{forWhat}ajun {left} havet.' },
  goalReached: { deva: 'लक्ष्य पूर्ण! {forWhat}{goal} जमा झाले।', roman: 'Lakshya purna! {forWhat}{goal} jama jhale.' },
  goalStatus: { deva: 'बचतीत {saved} जमा आहेत।', roman: 'Bachatit {saved} jama aahet.' },
  goalNone: { deva: 'बचत अजून रिकामी आहे। लक्ष्य सांगा, जसं: दिवाळीपर्यंत 5000 वाचवायचे आहेत।', roman: 'Bachat ajun rikami aahe. Lakshya sanga, jasa: Diwaliparyant 5000 vachvayche aahet.' },
  goalNudge: {
    deva: '{forWhat}बचतीत अजून {left} हवेत। यातले काही टाकायचे असतील तर सांगा: 200 वाचवले।',
    roman: '{forWhat}bachatit ajun {left} havet. Yatle kahi takayche astil tar sanga: 200 vachavle.',
  },
  lineGoal: { deva: 'लक्ष्य: {amount} वाचवायचे', roman: 'lakshya: {amount} vachvayche' },
  lineSaving: { deva: '{date}, बचतीत {amount}', roman: '{date}, bachatit {amount}' },
  lineWithdraw: { deva: '{date}, बचतीतून {amount} काढले', roman: '{date}, bachatitun {amount} kadhle' },
  complaintWho: { deva: 'कोणत्या ठेकेदाराची तक्रार? जसं: रमेशची तक्रार दिली।', roman: 'Konatya thekedarachi takrar? Jasa: Rameshchi takrar dili.' },
  complaintFiled: {
    deva: 'लिहून घेतलं: {date} {contractor} ठेकेदाराची तक्रार{where} दिली। सुनावणीची तारीख मिळाली की सांगा, जसं: सुनावणी 5 तारखेला आहे।',
    roman: 'Lihun ghetla: {date} {contractor} thekedarachi takrar{where} dili. Sunavanichi tarikh milali ki sanga, jasa: sunavani 5 tarkhela aahe.',
  },
  complaintFiledHearing: {
    deva: 'लिहून घेतलं: {date} {contractor} ठेकेदाराची तक्रार{where} दिली, सुनावणी {due} आहे। एक दिवस आधी आठवण करून देईन।',
    roman: 'Lihun ghetla: {date} {contractor} thekedarachi takrar{where} dili, sunavani {due} aahe. Ek divas aadhi aathvan karun dein.',
  },
  hearingSaved: {
    deva: 'लिहून घेतलं: {contractor} ठेकेदाराच्या प्रकरणाची सुनावणी {due} आहे। एक दिवस आधी आठवण करून देईन।',
    roman: 'Lihun ghetla: {contractor} thekedarachya prakaranachi sunavani {due} aahe. Ek divas aadhi aathvan karun dein.',
  },
  hearingWhen: { deva: 'सुनावणी कधी आहे? तारखेसह सांगा, जसं: सुनावणी 5 तारखेला आहे।', roman: 'Sunavani kadhi aahe? Tarkhesah sanga, jasa: sunavani 5 tarkhela aahe.' },
  complaintClosed: { deva: 'लिहून घेतलं: {contractor} ठेकेदाराची तक्रार {date} बंद झाली।', roman: 'Lihun ghetla: {contractor} thekedarachi takrar {date} band jhali.' },
  complaintLeftOwed: { deva: 'नोंदीत अजूनही {total} बाकी आहे।', roman: 'Nondit ajunhi {total} baaki aahe.' },
  complaintLeftNone: { deva: 'आता त्यांचं काही बाकी नाही।', roman: 'Aata tyancha kahi baaki nahi.' },
  complaintNone: { deva: 'अजून कोणतीही तक्रार नोंदलेली नाही। तक्रार दिल्यावर सांगा: तक्रार दिली।', roman: 'Ajun konatihi takrar nondleli nahi. Takrar dilyavar sanga: takrar dili.' },
  complaintStory: { deva: 'तुम्ही {contractor} ठेकेदाराची तक्रार {date}{where} दिली होती।', roman: 'Tumhi {contractor} thekedarachi takrar {date}{where} dili hoti.' },
  complaintNextHearing: { deva: 'सुनावणी {due} आहे।', roman: 'Sunavani {due} aahe.' },
  complaintLastHearing: { deva: 'मागची सुनावणी {due} होती। पुढची तारीख मिळाली की सांगा।', roman: 'Magchi sunavani {due} hoti. Pudhchi tarikh milali ki sanga.' },
  complaintNoHearing: { deva: 'सुनावणीची तारीख अजून नोंदलेली नाही।', roman: 'Sunavanichi tarikh ajun nondleli nahi.' },
  complaintPaidSince: { deva: 'तेव्हापासून त्यांनी {amount} दिले; अजून {total} बाकी आहे।', roman: 'Tevhapasun tyanni {amount} dile; ajun {total} baaki aahe.' },
  complaintNothingSince: { deva: 'तेव्हापासून त्यांनी काहीच दिलं नाही; {total} अजूनही बाकी आहे।', roman: 'Tevhapasun tyanni kahich dila nahi; {total} ajunhi baaki aahe.' },
  complaintClosedOn: { deva: 'ही तक्रार {date} बंद झाली।', roman: 'Hi takrar {date} band jhali.' },
  hearingTomorrow: {
    deva: 'लक्षात ठेवा: उद्या {contractor} ठेकेदाराच्या प्रकरणाची सुनावणी आहे। क्लेम फाइल आणि सगळे कागद सोबत न्या।',
    roman: 'Lakshat theva: udya {contractor} thekedarachya prakaranachi sunavani aahe. Claim file ani sagle kagad sobat nya.',
  },
  hearingToday: {
    deva: 'आज {contractor} ठेकेदाराच्या प्रकरणाची सुनावणी आहे। क्लेम फाइल आणि सगळे कागद सोबत न्या।',
    roman: 'Aaj {contractor} thekedarachya prakaranachi sunavani aahe. Claim file ani sagle kagad sobat nya.',
  },
  hearingPassed: {
    deva: '{contractor} ठेकेदाराच्या प्रकरणाची सुनावणी {date} होती। पुढची तारीख मिळाली असेल तर सांगा।',
    roman: '{contractor} thekedarachya prakaranachi sunavani {date} hoti. Pudhchi tarikh milali asel tar sanga.',
  },
  personSame: { deva: 'हो {name} जी, तुमचीच डायरी उघडी आहे। सांगा।', roman: 'Ho {name} ji, tumchich diary ughadi aahe. Sanga.' },
  personSwitch: { deva: 'नमस्कार {name} जी। तुमची डायरी उघडत आहे।', roman: 'Namaskar {name} ji. Tumchi diary ughadat aahe.' },
  householdNew: {
    deva: 'या फोनवर {name} जी यांची डायरी नाही। {name} जी यांची वेगळी डायरी बनवू का? {owner} जी यांचा हिशोब वेगळा राहील।',
    roman: 'Ya phonevar {name} ji yanchi diary nahi. {name} ji yanchi vegli diary banvu ka? {owner} ji yancha hishob vegla rahil.',
  },
  householdMade: {
    deva: '{name} जी यांची नवीन डायरी तयार झाली। हवं तर "पिन लावा" सांगून ती स्वतःच्या पिनने बंद करता येईल।',
    roman: '{name} ji yanchi navin diary tayar jhali. Hava tar "PIN lava" sangun ti swatahchya PIN ne band karta yeil.',
  },
  householdKept: { deva: 'ठीक आहे। {owner} जी यांचीच डायरी चालू आहे।', roman: 'Theek aahe. {owner} ji yanchich diary chalu aahe.' },
  householdFull: { deva: 'या फोनवर आधीच चार डायऱ्या आहेत, अजून बनवता येणार नाही।', roman: 'Ya phonevar aadhich chaar dairya aahet, ajun banvta yenar nahi.' },
  reconcileWho: { deva: 'कोणत्या ठेकेदाराचा हिशोब जुळवायचा आहे?', roman: 'Konatya thekedaracha hishob julvaycha aahe?' },
  reconcileMatch: { deva: 'तुमचा आणि {contractor} चा हिशोब जुळतो: {total} बाकी।', roman: 'Tumcha ani {contractor} cha hishob julto: {total} baaki.' },
  reconcileMore: {
    deva: 'तुमच्या नोंदीनुसार {mine} बाकी आहे; {contractor} {theirs} सांगतात, जे जास्त आहे। त्यांना विचारून घ्या।',
    roman: 'Tumchya nondinusar {mine} baaki aahe; {contractor} {theirs} sangtat, je jaast aahe. Tyanna vicharun ghya.',
  },
  reconcileLess: {
    deva: 'तुमच्या हिशोबाने {mine} बाकी आहे: {breakdown}। {contractor} {theirs} सांगतात, {diff} चा फरक आहे। {hint} तक्रार अर्ज बनवू का?',
    roman: 'Tumchya hishobane {mine} baaki aahe: {breakdown}. {contractor} {theirs} sangtat, {diff} cha pharak aahe. {hint} Takrar arja banvu ka?',
  },
  hintDays: { deva: 'कदाचित {dates} चा दिवस त्यांच्या हिशोबात नाही।', roman: 'Kadachit {dates} cha divas tyanchya hishobat nahi.' },
  hintOther: { deva: 'कदाचित एखादा भरणा तुम्ही नोंदवला नाही, किंवा एखादा दिवस त्यांच्या हिशोबातून सुटला।', roman: 'Kadachit ekhada bharna tumhi nondavla nahi, kinva ekhada divas tyanchya hishobatun sutla.' },
  reconcileKept: { deva: 'ठीक आहे। प्रत्येक दिवस तुमच्या डायरीत सील आहे, हवं तेव्हा दाखवू शकता।', roman: 'Theek aahe. Pratyek divas tumchya diaryt seal aahe, hava tevha dakhavu shakta.' },
  yearStory: {
    deva: 'तुमचं वर्ष: {days} दिवस काम, {earned} कमावले। सर्वात जास्त {contractor} कडे, {cdays} दिवस। {owed} अजूनही बाकी आहे। तुमची भिंत {days} विटांची आहे।',
    roman: 'Tumcha varsha: {days} divas kaam, {earned} kamavle. Sarvat jaast {contractor} kade, {cdays} divas. {owed} ajunhi baaki aahe. Tumchi bhint {days} vitanchi aahe.',
  },
  yearStoryPaid: {
    deva: 'तुमचं वर्ष: {days} दिवस काम, {earned} कमावले। सर्वात जास्त {contractor} कडे, {cdays} दिवस। सगळे पैसे मिळाले। तुमची भिंत {days} विटांची आहे।',
    roman: 'Tumcha varsha: {days} divas kaam, {earned} kamavle. Sarvat jaast {contractor} kade, {cdays} divas. Sagle paise milale. Tumchi bhint {days} vitanchi aahe.',
  },
  yearEmpty: { deva: 'मागच्या 12 महिन्यांत अजून कोणतंही काम नोंदलेलं नाही।', roman: 'Magchya 12 mahinyant ajun konatahi kaam nondlela nahi.' },
  confirmAgreement: {
    deva: 'पक्की बोलणी: {contractor} ठेकेदार, {site} साइट, रोज {rate}{days}, {date} पासून। बरोबर आहे?',
    roman: 'Pakki bolni: {contractor} thekedar, {site} site, roj {rate}{days}, {date} pasun. Barobar aahe?',
  },
  confirmAgreementNoSite: {
    deva: 'पक्की बोलणी: {contractor} ठेकेदार, रोज {rate}{days}, {date} पासून। बरोबर आहे?',
    roman: 'Pakki bolni: {contractor} thekedar, roj {rate}{days}, {date} pasun. Barobar aahe?',
  },
  agreementSaved: { deva: 'लिहून घेतलं। आता रोजचा हिशोब या बोलणीशी जुळवून पाहीन।', roman: 'Lihun ghetla. Aata rojcha hishob ya bolnishi julvun pahin.' },
  agreementMismatch: {
    deva: '{date} रोज {rate} ची पक्की बोलणी झाली होती, आता {agreed} सांगताय। {agreed} च लिहू का?',
    roman: '{date} roj {rate} chi pakki bolni jhali hoti, aata {agreed} sangtay. {agreed} ch lihu ka?',
  },
  askContractorAgreement: { deva: 'कोणत्या ठेकेदारासोबत बोलणी पक्की झाली?', roman: 'Konatya thekedarasobat bolni pakki jhali?' },
  lineAgreement: { deva: '{date}, {contractor} सोबत रोज {rate} ची पक्की बोलणी', roman: '{date}, {contractor} sobat roj {rate} chi pakki bolni' },
  confirmPaymentExtra: {
    deva: '{prefix}{date}, {contractor} ठेकेदाराकडून {paid} मिळाले। हे बाकीपेक्षा {extra} जास्त आहे, पुढच्या कामात धरले जातील। बरोबर आहे?',
    roman: '{prefix}{date}, {contractor} thekedarakadun {paid} milale. He baakipeksha {extra} jaast aahe, pudhchya kamat dharle jatil. Barobar aahe?',
  },
  smsFrom: { deva: 'बँक SMS: {amount}, {date}, पाठवणारे: {payer}।', roman: 'Bank SMS: {amount}, {date}, pathavnare: {payer}.' },
  smsFromNoName: { deva: 'बँक SMS: {amount}, {date}।', roman: 'Bank SMS: {amount}, {date}.' },
  smsNotCredit: { deva: 'हा SMS पैसे आल्याचा वाटत नाही।', roman: 'Ha SMS paise alyacha vatat nahi.' },
  smsUnreadable: { deva: 'या SMS मधली रक्कम समजली नाही।', roman: 'Ya SMS madhli rakkam samajli nahi.' },
  smsDuplicate: { deva: 'हा SMS आधीच नोंदवला आहे।', roman: 'Ha SMS aadhich nondavla aahe.' },
  smsHow: {
    deva: 'बँकेचा SMS कॉपी करून “बँक SMS” मध्ये चिकटवा, किंवा SMS ॲपमधून शेअर करून मजुरी हिशोब निवडा।',
    roman: 'Bankecha SMS copy karun “Bank SMS” madhye chiktava, kinva SMS appmadhun share karun Majuri Hishob nivda.',
  },
  festival: { deva: '{wish}', roman: '{wish}' },
};

// English: spoken in English; the Hindi line is kept underneath in captions.
const EN_TEXT: Record<ReplyKey, string> = {
  greet: 'Hello {name}. Tell me about today’s work.',
  greetShort: 'Hello {name}.',
  helplineSay: 'India Labourline helps get unpaid wages back. The call is free: {number}.',
  caseIntro: 'Call India Labourline and say this:',
  caseName: 'My name is {name}, I am a daily-wage worker.',
  caseWho: 'I worked {days} days for contractor {contractor}{place}, from {from} to {to}.',
  caseOwed: '{owed} is unpaid, the oldest for {age} days.',
  caseBroken: 'The contractor broke {count} promises to pay.',
  caseCuts: '{amount} was cut from my wages without my agreement.',
  caseBuilder: 'The site belongs to {builder}.',
  caseProof: 'I have a record of every day, confirmed by voice and sealed.',
  caseNumber: 'India Labourline: 1800 833 9020, the call is free.',
  caseNothing: 'Nothing is owed to you right now. India Labourline: 1800 833 9020.',
  thekaQ: 'Contractor {contractor}{place}: {total} for the whole job. Is that right?',
  thekaQGot: 'Contractor {contractor}{place}: {total} for the whole job, {got} received, {left} when it is finished. Is that right?',
  thekaSaved: 'Saved. When the job is done, say: the contract is finished.',
  thekaDayQ: '{date}, contractor {contractor}{place}, work on the contract. {paid} received. Is that right?',
  thekaPayQ: '{date}, {paid} received from {contractor} for the contract. {got} so far, of {total}. Is that right?',
  thekaDoneQ: 'Contractor {contractor}: the contract is finished. {total} in all, {got} received, {left} owed. Is that right?',
  thekaSoFar: '{contractor}’s contract is for {total}: {got} received, {left} when it is finished. {days} days worked.',
  thekaNone: 'No contract is running. Say it like: contract with Ramesh, twenty thousand for the whole job.',
  lineTheka: '{contractor}, {total} for the whole job',
  lineThekaDay: '{date}, {contractor}, work on the contract, {paid} received',
  lineThekaDone: '{date}, {contractor}, contract finished, {agreed}',
  skillQ: 'One question: are you a skilled worker, like a mason, or a helper? The legal minimum depends on it.',
  skillSaved: 'Saved: {skill}. Your days are now compared with the legal minimum of {min} a day.',
  skillLater: 'Okay. Any time, say: I am a mason, or I am a helper.',
  builderQ: 'Contractor {contractor}’s site belongs to {builder}. Is that right?',
  builderSaved: 'Saved. This name goes on the complaint letter: if the contractor doesn’t pay, the builder must.',
  builderNo: 'Okay, not saved.',
  builderWho: 'Whose site? Say it like: Ramesh’s site belongs to Lodha builder.',
  greetGuided: 'Hello {name}. Let’s write down today’s work, one thing at a time.',
  greetExample: 'Hello {name}. Tell me today’s work in one go, like: worked for {contractor}, {agreed} agreed, 200 received.',
  repeatQ: 'Did you work for {contractor} again today{place}, {agreed} agreed?',
  repeatQNoRate: 'Did you work for {contractor} again today{place}?',
  repeatNo: 'Okay, I’ll ask one thing at a time.',
  greetWithDraft: 'Hello {name}. One entry from last time still needs your confirmation.',
  askName: 'Welcome to Mazdoori Hisaab! What is your name?',
  nameSaved: 'Thank you, {name}. Now let’s write down today’s work, one thing at a time.',
  askNameAgain: 'Just say your name, like: my name is Raju.',
  confirmWork: '{date}, contractor {contractor}, {site} site{extra}. {agreed} agreed, {paid} received, {balance} pending. Is that right?',
  confirmWorkNoSite: '{date}, contractor {contractor}{extra}. {agreed} agreed, {paid} received, {balance} pending. Is that right?',
  confirmWorkMulti: '{days} days, {from} to {to}, contractor {contractor}{place}{extra}. {agreed} a day, {total} in all. {paid} received, {balance} pending. Is that right?',
  confirmPayment: '{date}, {paid} received from {contractor}. {contractor} now owes {balance}. Is that right?',
  saved: 'Saved. {contractor} owes you {total} in total.',
  savedAllPaid: 'Saved. {contractor} has paid everything.',
  balanceOne: '{contractor} owes you {total}, for {days} days.',
  balanceOneZero: '{contractor} has paid everything. Nothing is pending.',
  balanceAll: '{total} pending in total. {breakdown}.',
  balanceNone: 'Nothing is pending right now.',
  recordOne: 'Your record for {contractor} is ready. You can send it to a union or helpline.',
  recordAll: 'Your full record is ready. You can send it to a union or helpline.',
  summary: '{period}: {days} days of work, {earned} earned, {received} received. {owed} pending in total.',
  summaryEmpty: '{period}: no work recorded. {owed} pending in total.',
  undoConfirm: 'Last entry: {what}. Shall I remove it?',
  undoDone: 'Removed. {contractor} owes you {total} in total.',
  undoKept: 'Okay, I kept it.',
  undoNothing: 'There is no entry to remove.',
  noise: 'I couldn’t hear that clearly. Please say it once more.',
  slotIntro: 'No problem, I’ll ask one thing at a time.',
  askContractor: 'Which contractor did you work for?',
  askContractorPayment: 'Which contractor paid you?',
  askAgreed: 'How much was agreed?',
  askPaid: 'How much did you receive? If nothing, say “no”.',
  askPaymentAmount: 'How much did you receive?',
  askWhatWrong: 'What’s wrong? For example: “not 650, 600”.',
  confirmYesNo: 'Please say yes or no. Is that right?',
  fuzzyContractor: 'Do you mean {contractor} from {site}?',
  fuzzyContractorNoSite: 'Do you mean {contractor}?',
  newContractor: 'New contractor: {contractor}. Is that right?',
  suspiciousPaid: '{agreed} agreed and {paid} received? Is that right?',
  suspiciousHigh: '{agreed} agreed? That is much higher than usual. Is that right?',
  suspiciousLow: 'Only {agreed}? Is that right?',
  discarded: 'Okay, I removed that entry. Please say it again.',
  silenceNudge: 'I’m listening, go ahead.',
  silenceEnd: 'Please call again. Goodbye.',
  draftKept: 'I’ve kept the unfinished entry and will ask next time.',
  help: 'You can say: today’s work, how much is pending, or make a record. To hear everything, say: help.',
  noContractors: 'No contractors yet. First tell me about today’s work.',
  unknownContractor: 'I could not find a contractor named {contractor}.',
  nudgeOverdue: 'A reminder: {contractor} has owed you {total} for {days} days.',
  complaintMade: 'Your complaint letter about {contractor} is ready. Sign it or add your thumbprint, and give it to a union or the labour office.',
  complaintNothing: '{contractor} owes you nothing, so no complaint is needed.',
  askPin: 'Hello {name}. Please say your four-digit PIN.',
  pinWrong: 'That PIN is wrong. Please try again.',
  pinLocked: 'Too many wrong PINs. Please call again later.',
  askNewPin: 'Say a new four-digit PIN. Don’t tell it to anyone.',
  askPinAgain: 'Say the same PIN again to confirm.',
  pinMismatch: 'The two PINs were different. Say a new PIN again.',
  pinSet: 'Your PIN is set. I will ask for it on your next call.',
  pinBadFormat: 'Say four digits, like: four seven two one.',
  workDaysEnough: 'You have {days} days of work recorded in the last 12 months. That meets the welfare board’s 90 days. Your work-day statement is ready.',
  workDaysShort: 'You have {days} days of work recorded in the last 12 months. You need {left} more days to reach 90.',
  corroborated: '{count} co-workers also recorded work at this site on the same day. Your record is stronger now.',
  unionShareOn: 'Okay, your record will be shared with your union. Nothing is ever sent to the contractor.',
  unionShareOff: 'Okay, I’ve stopped sharing with your union.',
  unionNone: 'You are not part of a union yet.',
  confirmAdvance: '{date}, {paid} advance from {contractor}. It will be cut from later wages. Is that right?',
  advanceOutstanding: 'Saved. You still have {total} of advance from {contractor}; it will be cut from later wages.',
  balanceAdvance: 'You still have {total} of advance from {contractor}.',
  confirmPromise: '{contractor} promised to pay {amount} by {due}. Is that right?',
  confirmPromiseNoAmount: '{contractor} promised to pay by {due}. Is that right?',
  promiseSaved: 'Saved. When that day comes, I’ll ask whether you were paid.',
  askDueDate: 'When did they say they would pay? For example: Saturday, or next Monday.',
  askContractorPromise: 'Which contractor made the promise?',
  promiseDue: '{contractor} promised to pay {amount} by {due}. Were you paid?',
  promiseDueNoAmount: '{contractor} promised to pay you by {due}. Were you paid?',
  promiseBroken: 'Okay, I’ve noted that the promise was broken. It will go in your complaint letter too.',
  confirmDeduction: '{date}, {contractor} cut {amount}. Is that right?',
  deductionSaved: 'Saved. This cut is recorded as disputed and is not taken off what you are owed. It will go in your complaint.',
  askDeductionAmount: 'How much did they cut?',
  askContractorDeduction: 'Which contractor cut your money?',
  confirmIncident: '{date}, you were hurt at {site} site, working for {contractor}. Is that right?',
  confirmIncidentNoSite: '{date}, you were hurt working for {contractor}. Is that right?',
  incidentSaved: 'Saved. Please take care. Keep the doctor’s note and medicine bills safe.',
  askContractorIncident: 'Which contractor were you working for when you got hurt?',
  noWorkSaved: 'Okay, I’ve noted that there was no work {date}. If that’s wrong, say “remove it”.',
  whereWorked: '{date} you worked for {contractor}.',
  whereWorkedSite: '{date} you worked for {contractor} at {site} site.',
  whereNoWork: '{date} there was no work.',
  whereNone: 'No work is recorded for {date}.',
  lastPayment: '{contractor} last paid you {paid}, {date}.',
  lastPaymentAll: 'Your last money was {paid} from {contractor}, {date}.',
  lastPaymentNone: 'No money from {contractor} is recorded yet.',
  lastPaymentNoneAll: 'No money received is recorded yet.',
  contractorDays: 'You have {days} days of work recorded with {contractor}.',
  readEntriesIntro: 'Here are your last {count} entries.',
  readEntriesDay: '{date}: {count} entries.',
  readEntriesNone: 'There are no entries.',
  lineWork: '{date}, {contractor}, {agreed} agreed, {paid} received',
  linePayment: '{date}, {paid} received from {contractor}',
  lineAdvance: '{date}, {paid} advance from {contractor}',
  linePromise: '{contractor} promised to pay by {due}',
  lineBroken: '{date}, {contractor} broke a promise',
  lineDeduction: '{date}, {contractor} cut {amount}',
  lineIncident: '{date}, hurt working for {contractor}',
  lineComplaintFiled: '{date}, complaint filed against {contractor}',
  lineHearing: 'the hearing against {contractor}, {due}',
  lineComplaintClosed: '{date}, complaint against {contractor} closed',
  lineNoWork: '{date}, no work',
  undoDoneNote: 'Removed.',
  langSwitched: 'Okay, I will speak in English now.',
  helpFull: 'You can tell me: today’s work and money, an advance, a cut, a contractor’s promise, an injury, or no work today. You can ask: how much is pending, where did I work yesterday, when was I last paid, read my last entries. And: remove it, make a complaint, make a record, speak Hindi.',
  confirmFix: '{what}. Shall I change {from} to {to}?',
  fixDone: 'Fixed. The old entry stays crossed out in your record. {contractor} owes you {total} in total.',
  fixKept: 'Okay, I didn’t change it.',
  fixNotFound: 'I couldn’t find that entry. Say the day and the amount, like: yesterday not 650, 600.',
  checkWho: 'Which contractor do you want to know about?',
  checkWarn: '{workers} co-workers have worked for {contractor}. Of them, {owedWorkers} are owed {owed}, the oldest for {days} days.{extra} Be careful: settle the pay before you start.',
  checkOwed: '{workers} co-workers have worked for {contractor}. Of them, {owedWorkers} are owed {owed}, but not for long.{extra}',
  checkGood: '{workers} co-workers have worked for {contractor}. Everyone was paid, no complaints.{extra}',
  checkUnknown: 'There isn’t enough information about {contractor} yet. If you work there, record each day.',
  rateAt: 'In the last 7 days at {site}, {workers} co-workers were paid {min} to {max} a day, usually {typical}.',
  rateAll: 'In the last 7 days, {workers} co-workers were paid {min} to {max} a day, usually {typical}.',
  rateNoneAt: 'Not enough co-workers have recorded work at {site} yet, so I can’t give a rate.',
  rateNone: 'Not enough co-workers have recorded work yet, so I can’t give a rate.',
  rateYours: 'You were last paid {yours}.',
  rateYoursLow: 'You were last paid {yours}, which is low. Ask for {typical} next time.',
  minWage: 'The legal minimum is about {min} a day. This month you were paid less on {days} days, {gap} short in all.',
  minWageOk: 'The legal minimum is about {min} a day. This month you were not paid less than that.',
  belowMinWage: 'Remember, the legal minimum is about {min} a day. This is {gap} short.',
  homeNoteMade: 'This week’s account for your family is ready. Press share to send it on WhatsApp.',
  witnessNoEntry: 'I couldn’t find a day of work to be witnessed.',
  witnessAsked: 'Okay, {name} will be asked on their next call. If they say yes, your day ({date}) gets stronger.',
  witnessUnknown: 'I couldn’t find a co-worker called {name} in your union.',
  witnessQ: '{from} says you were with them {date}, working for {contractor} at {site} site. Is that right?',
  witnessQNoSite: '{from} says you were with them {date}, working for {contractor}. Is that right?',
  witnessYes: 'Thank you. {from}’s day is stronger now.',
  witnessNo: 'Okay, I’ve noted that you weren’t there.',
  schemesEligible: 'You have {days} days of work recorded, which meets the 90-day rule. After registering with the board you can get help with children’s education, accidents, and ₹30,000 for a first marriage. Take Form V, Aadhaar and this statement to your union.',
  schemesShort: 'The board’s schemes need 90 days of work in 12 months. You have {days}; {left} more to go. Keep recording each day.',
  escalate15: '{contractor} has owed you {total} for {days} days. Shall I make the complaint letter?',
  escalate30: '{contractor} has owed you {total} for {days} days, more than a month. Shall I make the full file for the labour office?',
  escalateLater: 'Okay. Whenever you want, say: make a complaint.',
  claimMade: 'The full file for the labour office is ready: every day’s account, broken promises, cuts, co-workers’ word and the gap to the legal minimum. Take it to your union. India Labourline helps get unpaid wages back; the call is free: 1800 833 9020.',
  collectiveQ: '{count} co-workers like you are owed money by {contractor}. Shall the union complain for all of you together? It goes only when {needed} say yes.',
  collectiveYes: 'Okay. When {needed} co-workers say yes, the union will complain for all of you together. Until then nothing is sent.',
  collectiveNo: 'Okay, your choice.',
  askScript: 'Say it like this: “{contractor}, I am owed {total} for {days} days, since {since}. I have every day written down. When will you pay? Please give me a date.” Tell me the day they say, and I’ll remind you.',
  scriptNothing: '{contractor} owes you nothing.',
  paydayKnown: '{contractor} usually pays on {weekday}: {times} of the last {of} times.',
  paydayUnknown: 'There’s no clear payday for {contractor} yet.',
  paydayToday: 'Today is {weekday}. {contractor} usually pays today, and owes you {total}. Ask today.',
  paydayTomorrow: 'Tomorrow is {weekday}. {contractor} usually pays on {weekday}, and owes you {total}. Ask tomorrow.',
  crewQ: '{from} recorded that you worked {date} for {contractor} at {site} site, {agreed} agreed. Shall I add it to your diary?',
  crewQNoSite: '{from} recorded that you worked {date} for {contractor}, {agreed} agreed. Shall I add it to your diary?',
  crewNo: 'Okay, I didn’t add it.',
  crewAlready: 'That day is already in your diary.',
  crewAsked: '{names} will be asked on their next call to add this day to their own diary.',
  crewMissing: 'I couldn’t find {names} in your union.',
  linePhoto: '{date}, photo proof',
  chaiLine: 'A word on your rights, with your tea: {line}',
  confirmPaymentBank: 'From the bank SMS: {date}, {paid} received from {contractor}. {contractor} now owes {balance}. Is that right?',
  peshgiStuck: 'You took an advance of {advance} from {contractor} {since}. You have worked {days} days since, and {debt} is still outstanding: the advance has not gone down. Is this advance stopping you from leaving their work?',
  peshgiBonded: 'Then this may be bonded labour, which is illegal under the Bonded Labour System (Abolition) Act, 1976. Where that is proven, the law treats such a debt as cancelled. I’ve made the labour-office file, with every day on record. Show it to a union or the labour office.',
  peshgiNo: 'Okay. An advance should be recovered from your wages; keep logging each day, the record is yours.',
  peshgiOvercut: '{contractor} gave you an advance of {advance} but has cut {cut} so far, {extra} more than the advance. Shall I make the labour-office file?',
  peshgiOvercutYes: 'The file is ready, with the extra cuts on record. Show it to a union or the labour office.',
  goalSet: 'Noted: save {amount}{target}.',
  goalPace: 'That’s about {perDay} a day for {days} days.',
  goalTip: 'Whenever you put money aside, say: saved 200 today.',
  goalHow: 'How much do you want to save? For example: I want to save 5000 by Diwali.',
  savedMoney: 'Well done! {amount} put aside; {saved} saved so far. If that’s wrong, say “remove it”.',
  withdrawn: 'Noted: took {amount} out of savings; {saved} left.',
  savingTooMuch: 'Your savings have only {saved}.',
  goalLeft: '{left} more to go{forWhat}.',
  goalReached: 'Goal reached! {goal} saved{forWhat}.',
  goalStatus: 'You have {saved} saved.',
  goalNone: 'Nothing saved yet. Tell me a goal, like: I want to save 5000 by Diwali.',
  goalNudge: 'You need {left} more{forWhat}. To put some of this aside, say: saved 200.',
  lineGoal: 'goal: save {amount}',
  lineSaving: '{date}, {amount} saved',
  lineWithdraw: '{date}, {amount} taken out of savings',
  complaintWho: 'Which contractor is the complaint about? For example: I filed the complaint against Ramesh.',
  complaintFiled: 'Noted: you filed the complaint against {contractor}{where} {date}. When you get a hearing date, tell me, like: the hearing is on the 5th.',
  complaintFiledHearing: 'Noted: you filed the complaint against {contractor}{where} {date}, and the hearing is {due}. I’ll remind you the day before.',
  hearingSaved: 'Noted: the hearing in the case against {contractor} is {due}. I’ll remind you the day before.',
  hearingWhen: 'When is the hearing? Say it with the date, like: the hearing is on the 5th.',
  complaintClosed: 'Noted: the complaint against {contractor} was closed {date}.',
  complaintLeftOwed: 'Your record still shows {total} owed.',
  complaintLeftNone: 'Nothing is owed by them now.',
  complaintNone: 'No complaint is on record yet. After you hand one in, say: I filed the complaint.',
  complaintStory: 'You filed the complaint against {contractor}{where} {date}.',
  complaintNextHearing: 'The hearing is {due}.',
  complaintLastHearing: 'The last hearing was {due}. Tell me when you get the next date.',
  complaintNoHearing: 'No hearing date is on record yet.',
  complaintPaidSince: 'Since then they have paid {amount}; {total} is still owed.',
  complaintNothingSince: 'Since then they have paid nothing; {total} is still owed.',
  complaintClosedOn: 'This complaint was closed {date}.',
  hearingTomorrow: 'A reminder: the hearing in the case against {contractor} is tomorrow. Take the claim file and all your papers.',
  hearingToday: 'The hearing in the case against {contractor} is today. Take the claim file and all your papers.',
  hearingPassed: 'The hearing in the case against {contractor} was {date}. If you got the next date, tell me.',
  personSame: 'Yes {name}, this is already your diary. Go ahead.',
  personSwitch: 'Hello {name}. Opening your diary.',
  householdNew: 'There is no diary for {name} on this phone. Shall I make a separate one for {name}? {owner}’s account stays separate.',
  householdMade: '{name}’s new diary is ready. Say “set a PIN” to lock it with a PIN of their own.',
  householdKept: 'Okay. {owner}’s diary stays open.',
  householdFull: 'This phone already has four diaries; I can’t add another.',
  reconcileWho: 'Which contractor’s account should I check?',
  reconcileMatch: 'Your record and {contractor}’s match: {total} owed.',
  reconcileMore: 'Your record says {mine} is owed; {contractor} says {theirs}, which is more. Ask them about it.',
  reconcileLess: 'By your record {mine} is owed: {breakdown}. {contractor} says {theirs}, a gap of {diff}. {hint} Shall I make the complaint letter?',
  hintDays: 'Probably {dates} is missing from their count.',
  hintOther: 'Perhaps a payment you didn’t record, or a day missing from their count.',
  reconcileKept: 'Okay. Every day is sealed in your diary; you can show it whenever you need.',
  yearStory: 'Your year: {days} days of work, {earned} earned. Most with {contractor}, {cdays} days. {owed} is still owed. Your wall is {days} bricks high.',
  yearStoryPaid: 'Your year: {days} days of work, {earned} earned. Most with {contractor}, {cdays} days. You were paid everything. Your wall is {days} bricks high.',
  yearEmpty: 'No work is recorded in the last 12 months yet.',
  confirmAgreement: 'Agreed with contractor {contractor} at {site} site: {rate} a day{days}, from {date}. Is that right?',
  confirmAgreementNoSite: 'Agreed with contractor {contractor}: {rate} a day{days}, from {date}. Is that right?',
  agreementSaved: 'Saved. I’ll check every day’s account against this agreement.',
  agreementMismatch: '{date} you agreed {rate} a day; now you say {agreed}. Shall I write {agreed}?',
  askContractorAgreement: 'Which contractor did you agree with?',
  lineAgreement: '{date}, agreed {rate} a day with {contractor}',
  confirmPaymentExtra: '{prefix}{date}, {paid} received from {contractor}. That is {extra} more than owed; it will count toward later work. Is that right?',
  smsFrom: 'Bank SMS: {amount}, {date}, sent by {payer}.',
  smsFromNoName: 'Bank SMS: {amount}, {date}.',
  smsNotCredit: 'That SMS doesn’t look like money coming in.',
  smsUnreadable: 'I couldn’t find the amount in that SMS.',
  smsDuplicate: 'That SMS is already in your diary.',
  smsHow: 'Copy the bank SMS and paste it in “Bank SMS”, or share it from your SMS app and choose Mazdoori Hisaab.',
  festival: '{wish}',
};
const EN = Object.fromEntries(
  (Object.keys(EN_TEXT) as ReplyKey[]).map((k) => [k, { deva: HI[k].deva, roman: EN_TEXT[k] }]),
) as Record<ReplyKey, Bilingual>;

/** Languages the app replies in. In English, `roman` holds the English line and is what gets spoken. */
export type ReplyLang = Lang;
export const REPLIES: Record<ReplyLang, Record<ReplyKey, Bilingual>> = { hi: HI, mr: MR, en: EN };

export function replyLang(lang: Lang | undefined): ReplyLang {
  return lang === 'mr' || lang === 'en' ? lang : 'hi';
}

/** A variable can differ between scripts, e.g. {deva: 'आज', roman: 'Aaj'}. */
export type ReplyVar = string | number | Bilingual;
export type ReplyVars = Record<string, ReplyVar>;

function fill(template: string, vars: ReplyVars, script: keyof Bilingual): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = vars[k];
    if (v === undefined) return '';
    if (typeof v === 'object') return v[script];
    return String(v);
  });
}

export function renderReply(key: ReplyKey, vars: ReplyVars = {}, lang: ReplyLang = 'hi'): Bilingual {
  const t = REPLIES[lang][key];
  const roman = fill(t.roman, vars, 'roman');
  return { deva: fill(t.deva, vars, 'deva'), roman: roman.charAt(0).toUpperCase() + roman.slice(1) };
}

const SMALL: Record<ReplyLang, Array<[string, string]>> = {
  hi: [['शून्य', 'shoonya'], ['एक', 'ek'], ['दो', 'do'], ['तीन', 'teen'], ['चार', 'chaar'], ['पाँच', 'paanch'], ['छह', 'chhah'], ['सात', 'saat'], ['आठ', 'aath'], ['नौ', 'nau'], ['दस', 'das']],
  mr: [['शून्य', 'shunya'], ['एक', 'ek'], ['दोन', 'don'], ['तीन', 'teen'], ['चार', 'chaar'], ['पाच', 'pach'], ['सहा', 'saha'], ['सात', 'saat'], ['आठ', 'aath'], ['नऊ', 'nau'], ['दहा', 'daha']],
  en: [['शून्य', 'zero'], ['एक', 'one'], ['दो', 'two'], ['तीन', 'three'], ['चार', 'four'], ['पाँच', 'five'], ['छह', 'six'], ['सात', 'seven'], ['आठ', 'eight'], ['नौ', 'nine'], ['दस', 'ten']],
};

/** 3 → {तीन, teen}; larger counts stay as digits. */
export function countWord(n: number, lang: ReplyLang = 'hi'): Bilingual {
  const w = SMALL[lang][n];
  return w ? { deva: w[0], roman: w[1] } : { deva: String(n), roman: String(n) };
}

const MONTHS: Record<ReplyLang, string[]> = {
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  mr: ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'],
  en: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
};
const MONTHS_ROMAN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RELATIVE: Record<ReplyLang, Array<[string, string]>> = {
  hi: [['आज', 'Aaj'], ['कल', 'Kal'], ['परसों', 'Parson']],
  mr: [['आज', 'Aaj'], ['काल', 'Kaal'], ['परवा', 'Parva']],
  en: [['आज', 'today'], ['कल', 'yesterday'], ['परसों', 'the day before yesterday']],
};

/** today → आज/Aaj, yesterday → कल/Kal, else "24 नवंबर"/"24 Nov". */
export function dateWord(date: string, today: string, yesterday: string, dayBefore: string, lang: ReplyLang = 'hi'): Bilingual {
  const rel = [today, yesterday, dayBefore].indexOf(date);
  if (rel >= 0) return { deva: RELATIVE[lang][rel][0], roman: RELATIVE[lang][rel][1] };
  const [, m, d] = date.split('-').map(Number);
  return { deva: `${d} ${MONTHS[lang][m - 1]}`, roman: `${d} ${MONTHS_ROMAN[m - 1]}` };
}

const PERIODS: Record<ReplyLang, Record<Period, Bilingual>> = {
  hi: {
    today: { deva: 'आज', roman: 'Aaj' },
    week: { deva: 'पिछले 7 दिन', roman: 'Pichhle 7 din' },
    month: { deva: 'इस महीने', roman: 'Is mahine' },
  },
  mr: {
    today: { deva: 'आज', roman: 'Aaj' },
    week: { deva: 'मागचे 7 दिवस', roman: 'Magche 7 divas' },
    month: { deva: 'या महिन्यात', roman: 'Ya mahinyat' },
  },
  en: {
    today: { deva: 'आज', roman: 'today' },
    week: { deva: 'पिछले 7 दिन', roman: 'the last 7 days' },
    month: { deva: 'इस महीने', roman: 'this month' },
  },
};

export function periodWord(p: Period, lang: ReplyLang = 'hi'): Bilingual {
  return PERIODS[lang][p];
}

const ENTRY_WORDS: Record<ReplyLang, { tay: Bilingual; mile: Bilingual; from: Bilingual; site: Bilingual }> = {
  hi: { tay: { deva: 'तय', roman: 'tay' }, mile: { deva: 'मिले', roman: 'mile' }, from: { deva: 'से', roman: 'se' }, site: { deva: 'साइट', roman: 'site' } },
  mr: { tay: { deva: 'ठरले', roman: 'tharle' }, mile: { deva: 'मिळाले', roman: 'milale' }, from: { deva: 'कडून', roman: 'kadun' }, site: { deva: 'साइट', roman: 'site' } },
  en: { tay: { deva: 'तय', roman: 'agreed' }, mile: { deva: 'मिले', roman: 'received' }, from: { deva: 'से', roman: 'from' }, site: { deva: 'साइट', roman: 'site' } },
};

/** "रमेश ठेकेदार, पिछले 7 दिन" / "Ramesh thekedaar, pichhle 7 din" / "Contractor Ramesh, the last 7 days". */
export function withContractor(lang: ReplyLang, contractor: Bilingual, label: Bilingual): Bilingual {
  const deva = `${contractor.deva} ठेकेदार, ${label.deva}`;
  if (lang === 'en') return { deva, roman: `contractor ${contractor.roman}, ${label.roman}` };
  const word = lang === 'mr' ? 'thekedar' : 'thekedaar';
  return { deva, roman: `${contractor.roman} ${word}, ${label.roman.charAt(0).toLowerCase()}${label.roman.slice(1)}` };
}

/** Short spoken description of a saved entry, for the undo question. */
export function entryPhrase(
  lang: ReplyLang,
  e: { kind: 'work' | 'payment'; date: Bilingual; contractor: Bilingual; agreed: string; paid: string },
): Bilingual {
  const w = ENTRY_WORDS[lang];
  const join = (s: keyof Bilingual) =>
    e.kind === 'payment'
      ? lang === 'en' && s === 'roman'
        ? `${e.date[s]}, ${e.paid} received from ${e.contractor[s]}`
        : `${e.date[s]}, ${e.contractor[s]} ${w.from[s]} ${e.paid} ${w.mile[s]}`
      : `${e.date[s]}, ${e.contractor[s]}, ${e.agreed} ${w.tay[s]}, ${e.paid} ${w.mile[s]}`;
  return { deva: join('deva'), roman: join('roman') };
}

const WEEKDAY_NAMES: Record<ReplyLang, Array<[string, string]>> = {
  hi: [['रविवार', 'ravivar'], ['सोमवार', 'somvar'], ['मंगलवार', 'mangalvar'], ['बुधवार', 'budhvar'], ['गुरुवार', 'guruvar'], ['शुक्रवार', 'shukravar'], ['शनिवार', 'shanivar']],
  mr: [['रविवार', 'ravivar'], ['सोमवार', 'somvar'], ['मंगळवार', 'mangalvar'], ['बुधवार', 'budhvar'], ['गुरुवार', 'guruvar'], ['शुक्रवार', 'shukravar'], ['शनिवार', 'shanivar']],
  en: [['रविवार', 'Sunday'], ['सोमवार', 'Monday'], ['मंगलवार', 'Tuesday'], ['बुधवार', 'Wednesday'], ['गुरुवार', 'Thursday'], ['शुक्रवार', 'Friday'], ['शनिवार', 'Saturday']],
};
const AHEAD: Record<ReplyLang, Array<[string, string]>> = {
  hi: [['आज', 'aaj'], ['कल', 'kal'], ['परसों', 'parson']],
  mr: [['आज', 'aaj'], ['उद्या', 'udya'], ['परवा', 'parva']],
  en: [['आज', 'today'], ['कल', 'tomorrow'], ['परसों', 'the day after tomorrow']],
};

/** 6 → शनिवार / shanivar / Saturday. */
export function weekdayWord(lang: ReplyLang, n: number): Bilingual {
  const [deva, roman] = WEEKDAY_NAMES[lang][n];
  return { deva, roman };
}

/** A day still ahead: आज / कल / परसों, a weekday within the week, else "5 दिसंबर". */
export function dueWord(date: string, today: string, lang: ReplyLang = 'hi'): Bilingual {
  const ahead = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  if (ahead >= 0 && ahead <= 2) return { deva: AHEAD[lang][ahead][0], roman: AHEAD[lang][ahead][1] };
  if (ahead > 2 && ahead < 7) {
    const [deva, roman] = WEEKDAY_NAMES[lang][new Date(`${date}T00:00:00Z`).getUTCDay()];
    return { deva, roman };
  }
  const [, m, d] = date.split('-').map(Number);
  return { deva: `${d} ${MONTHS[lang][m - 1]}`, roman: `${d} ${MONTHS_ROMAN[m - 1]}` };
}

/** ", आधा दिन" / ", 2 घंटे ओवरटाइम 150 मिलाकर" fragment for a work read-back. */
export function workExtra(
  lang: ReplyLang,
  e: { half?: boolean; overtime?: number; hours?: number; pieceQty?: number; pieceUnit?: 'sqft' | 'rft'; pieceRate?: number },
): Bilingual {
  const parts: Bilingual[] = [];
  // By the piece: "200 स्क्वेयर फ़ुट, 15 रुपये फ़ुट" / "250 चौरस फूट, फुटाला 18 रुपये" / "200 square feet at 15 rupees a foot"
  if (e.pieceQty !== undefined) {
    const q = String(e.pieceQty);
    const r = e.pieceRate !== undefined ? String(e.pieceRate) : undefined;
    const rft = e.pieceUnit === 'rft';
    if (lang === 'mr') {
      const u = rft ? { deva: 'रनिंग फूट', roman: 'running foot' } : { deva: 'चौरस फूट', roman: 'chauras foot' };
      parts.push({ deva: `${q} ${u.deva}${r ? `, फुटाला ${r} रुपये` : ''}`, roman: `${q} ${u.roman}${r ? `, futala ${r} rupaye` : ''}` });
    } else if (lang === 'en') {
      const u = rft ? 'running feet' : 'square feet';
      parts.push({ deva: `${q} ${rft ? 'रनिंग' : 'स्क्वेयर'} फ़ुट${r ? `, ${r} रुपये फ़ुट` : ''}`, roman: `${q} ${u}${r ? ` at ${r} rupees a foot` : ''}` });
    } else {
      const u = rft ? { deva: 'रनिंग फ़ुट', roman: 'running foot' } : { deva: 'स्क्वेयर फ़ुट', roman: 'square foot' };
      parts.push({ deva: `${q} ${u.deva}${r ? `, ${r} रुपये फ़ुट` : ''}`, roman: `${q} ${u.roman}${r ? `, ${r} rupaye foot` : ''}` });
    }
  }
  if (e.half) parts.push(lang === 'mr' ? { deva: 'अर्धा दिवस', roman: 'ardha divas' } : lang === 'en' ? { deva: 'आधा दिन', roman: 'half day' } : { deva: 'आधा दिन', roman: 'aadha din' });
  if (e.overtime) {
    const n = String(e.overtime);
    const h = e.hours;
    if (lang === 'mr') parts.push({ deva: `${h ? `${h} तास ` : ''}ओव्हरटाइम ${n} धरून`, roman: `${h ? `${h} taas ` : ''}overtime ${n} dharun` });
    else if (lang === 'en') parts.push({ deva: `${h ? `${h} घंटे ` : ''}ओवरटाइम ${n} मिलाकर`, roman: `including ${n} for ${h ? `${h} hours of ` : ''}overtime` });
    else parts.push({ deva: `${h ? `${h} घंटे ` : ''}ओवरटाइम ${n} मिलाकर`, roman: `${h ? `${h} ghante ` : ''}overtime ${n} milakar` });
  }
  return { deva: parts.map((p) => `, ${p.deva}`).join(''), roman: parts.map((p) => `, ${p.roman}`).join('') };
}

const SKILL_WORD: Record<'unskilled' | 'semiskilled' | 'skilled', Record<ReplyLang, Bilingual>> = {
  unskilled: { hi: { deva: 'हेल्पर (अकुशल)', roman: 'helper (akushal)' }, mr: { deva: 'हेल्पर (अकुशल)', roman: 'helper (akushal)' }, en: { deva: 'हेल्पर', roman: 'helper (unskilled)' } },
  semiskilled: { hi: { deva: 'अर्ध-कुशल', roman: 'ardh-kushal' }, mr: { deva: 'अर्धकुशल', roman: 'ardhkushal' }, en: { deva: 'अर्ध-कुशल', roman: 'semi-skilled' } },
  skilled: { hi: { deva: 'मिस्त्री (कुशल)', roman: 'mistri (kushal)' }, mr: { deva: 'मिस्त्री (कुशल)', roman: 'mistri (kushal)' }, en: { deva: 'मिस्त्री', roman: 'skilled worker' } },
};

/** "mistri (kushal)" / "helper (unskilled)". */
export function skillWord(skill: 'unskilled' | 'semiskilled' | 'skilled', lang: ReplyLang): Bilingual {
  return SKILL_WORD[skill][lang];
}

const AT_SITE: Record<ReplyLang, (s: string) => Bilingual> = {
  hi: (s) => ({ deva: ` ${s} साइट पर`, roman: ` ${s} site par` }),
  mr: (s) => ({ deva: ` ${s} साइटवर`, roman: ` ${s} sitevar` }),
  en: (s) => ({ deva: ` ${s} साइट पर`, roman: ` at the ${s} site` }),
};

/** " Malad साइट पर" / " at the Malad site", mid-sentence. */
export function atSite(site: string, lang: ReplyLang): Bilingual {
  return AT_SITE[lang](site);
}

const AND: Record<ReplyLang, Bilingual> = { hi: { deva: 'और', roman: 'aur' }, mr: { deva: 'आणि', roman: 'ani' }, en: { deva: 'और', roman: 'and' } };

/** "रमेश और सुरेश" / "Ramesh and Suresh". */
export function joinNames(lang: ReplyLang, names: Bilingual[]): Bilingual {
  const join = (s: keyof Bilingual) => {
    const xs = names.map((n) => n[s]);
    return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${AND[lang][s]} ${xs[xs.length - 1]}`;
  };
  return { deva: join('deva'), roman: join('roman') };
}

/** " 2 वादे तोड़े। ₹300 काटे।" fragment for a contractor check. */
export function checkExtra(lang: ReplyLang, broken: number, cuts: string | undefined): Bilingual {
  const out: Bilingual = { deva: '', roman: '' };
  if (broken > 0) {
    if (lang === 'mr') {
      out.deva += broken === 1 ? ' एक वचन मोडलं।' : ` ${broken} वचनं मोडली।`;
      out.roman += broken === 1 ? ' Ek vachan modla.' : ` ${broken} vachana modli.`;
    } else if (lang === 'en') {
      out.deva += broken === 1 ? ' एक वादा तोड़ा।' : ` ${broken} वादे तोड़े।`;
      out.roman += broken === 1 ? ' They broke a promise to pay.' : ` They broke ${broken} promises to pay.`;
    } else {
      out.deva += broken === 1 ? ' एक वादा तोड़ा।' : ` ${broken} वादे तोड़े।`;
      out.roman += broken === 1 ? ' Ek vaada toda.' : ` ${broken} vaade tode.`;
    }
  }
  if (cuts) {
    if (lang === 'mr') {
      out.deva += ` मजुरीतून ${cuts} कापले।`;
      out.roman += ` Majuritun ${cuts} kaple.`;
    } else if (lang === 'en') {
      out.deva += ` मज़दूरी से ${cuts} काटे।`;
      out.roman += ` They cut ${cuts} from wages.`;
    } else {
      out.deva += ` मज़दूरी से ${cuts} काटे।`;
      out.roman += ` Mazdoori se ${cuts} kaate.`;
    }
  }
  return out;
}

/** ", बोरीवली साइट" fragment for multi-day read-back. */
export function sitePlace(site: Bilingual | undefined, lang: ReplyLang = 'hi'): Bilingual {
  if (!site) return { deva: '', roman: '' };
  const w = ENTRY_WORDS[lang].site;
  return { deva: `, ${site.deva} ${w.deva}`, roman: `, ${site.roman} ${w.roman}` };
}

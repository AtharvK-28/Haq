// Text → canonical token stream. Handles Devanagari (Chrome hi-IN / mr-IN output),
// Roman Hinglish, Marathi, Devanagari digits and number words.

import { normalizeChars } from './chars';
import { isNumberWord, readNumber } from './numbers';
import { devaToRoman, hasDevanagari } from './translit';

export type Keyword =
  | 'KAAM' | 'KIYA' | 'TAY' | 'MILE' | 'DIYE' | 'BAAKI' | 'KITNA' | 'THEKEDAAR'
  | 'SITE' | 'RECORD' | 'BANAO' | 'YES' | 'NO' | 'TODAY' | 'YESTERDAY' | 'DAY_BEFORE'
  | 'NE' | 'SE' | 'OF' | 'YAHAN' | 'PE' | 'MEIN' | 'NAAM' | 'KUL' | 'MONEY' | 'KUCH'
  | 'DIN' | 'ROZ' | 'PEHLE' | 'HAFTA' | 'MAHINA' | 'HISAAB' | 'SUNAO' | 'REPEAT' | 'UNDO'
  | 'COMPLAINT' | 'PIN' | 'SETWORD' | 'FOR' | 'FROM'
  | 'WELFARE' | 'SAAL' | 'UNION' | 'SHARE' | 'OFF'
  | 'PROMISE' | 'WEEKDAY' | 'TOMORROW' | 'NEXT' | 'TAREEKH' | 'ADVANCE' | 'DEDUCT' | 'INJURY'
  | 'KAHAN' | 'KAB' | 'ENTRY' | 'LANGNAME' | 'HELP' | 'HALF' | 'OVERTIME' | 'HOURS'
  | 'SHOULD' | 'KAISA' | 'TRUST' | 'RATE' | 'NAKA' | 'SARKARI' | 'GHAR' | 'SEND' | 'WITNESS' | 'THERE' | 'YOJANA'
  | 'GANG' | 'HABIT' | 'KISDIN' | 'MAANG' | 'BAAT' | 'LOG' | 'CHAI' | 'SMS' | 'PAKKI' | 'CLAIM' | 'HEARING' | 'CLOSED' | 'GOAL' | 'SAVED' | 'GULLAK' | 'WITHDRAW'
  | 'SQFT' | 'RFT' | 'PER' | 'HELPLINE' | 'BUILDER' | 'SKILLED' | 'SEMISKILLED' | 'UNSKILLED' | 'THEKA';

export type Token =
  | { kind: 'kw'; kw: Keyword; raw: string }
  | { kind: 'num'; value: number; raw: string }
  | { kind: 'word'; roman: string; raw: string };

const LEXICON = new Map<string, Keyword>();
function kw(k: Keyword, words: string): void {
  for (const w of words.split(' ')) LEXICON.set(normalizeChars(w), k);
}

// Hindi + Hinglish
kw('KAAM', 'काम kaam kam kaaam majdoori mazdoori मजदूरी मज़दूरी dihadi dihaadi दिहाड़ी दिहाडी kaamkaj');
kw('KIYA', 'किया किये किए kiya kia kiye kiyaa');
kw('TAY', 'तय तै tay tai tey tae taya fix fixed');
kw('MILE', 'मिले मिला मिली mile mila mili milaa received');
kw('DIYE', 'दिए दिये दिया दी diye diya dia diyaa paid chukaye chukaya चुकाए चुकाया');
kw('BAAKI', 'बाकी बाकि baaki baki baqi baaqi bakaya बकाया udhaar udhar उधार pending balance');
kw('KITNA', 'कितना कितने कितनी kitna kitne kitni kitana');
kw('THEKEDAAR', 'ठेकेदार ठेकेदर thekedaar thekedar thekadar contractor malik मालिक');
kw('SITE', 'साइट साईट site sait');
kw('RECORD', 'रिकॉर्ड रिकार्ड रिकोर्ड record recard rekord');
kw('BANAO', 'बनाओ बनाइए बनाइये बनाना बना banao banaiye banana bana banaao nikalo निकालो');
kw('YES', 'हां हा हाँ haan han ha haa haanji haaji yes yeah sahi सही ठीक theek thik thick ok okay bilkul बिल्कुल बिलकुल');
kw('NO', 'नहीं नही nahi nahin nhi nahee galat गलत no nope नको nako');
kw('TODAY', 'आज aaj aj today');
kw('YESTERDAY', 'कल काल kal kaal yesterday');
kw('DAY_BEFORE', 'परसों परसो परवा parson parso parsoon parsun parva');
kw('NE', 'ने ne');
kw('SE', 'से se');
kw('OF', 'का की के ka ki ke kaa kee');
kw('YAHAN', 'यहां यहाँ यहा yahan yaha yahaan pass paas पास');
kw('PE', 'पे पर pe par pai');
kw('MEIN', 'में mein mai me');
kw('NAAM', 'नाम naam nam');
kw('KUL', 'कुल kul total sab सब saara sara सारा poora pura पूरा');
kw('MONEY', 'रुपये रुपए रुपया रूपये रूपए रुपय rupaye rupaiye rupay rupees rupee rs ₹ paise paisa पैसे पैसा');
kw('KUCH', 'कुछ kuch kuchh');
kw('DIN', 'दिन din dino dinon दिनों days day');
kw('ROZ', 'रोज रोज़ roz rooz roj rozana रोजाना daily pratidin प्रतिदिन');
kw('PEHLE', 'पहले pehle pahle pehele ago');
kw('HAFTA', 'हफ्ते हफ्ता हफ़्ते हफ़्ता hafte hafta haftey week saptah सप्ताह');
kw('MAHINA', 'महीने महीना mahine mahina month');
kw('HISAAB', 'हिसाब hisaab hisab hisaap summary');
kw('SUNAO', 'सुनाओ सुनाइए सुनाइये सुना sunao sunaiye suna batao bataiye बताओ बताइए');
kw('REPEAT', 'दोबारा dobara dubara dobaara repeat');
kw('UNDO', 'हटाओ हटाइए हटा hatao hataiye hata mitao मिटाओ delete cancel रद्द radd');

// Marathi
kw('KIYA', 'केलं केले केला केलंय kela kele kelay');
kw('TAY', 'ठरले ठरला ठरलं tharle tharla tharla');
kw('MILE', 'मिळाले मिळाला मिळालं मिळाली milale milala milali');
kw('DIYE', 'दिले दिला दिली dile dila');
kw('KITNA', 'किती kiti');
kw('THEKEDAAR', 'ठेकेदारा thekedara');
kw('BANAO', 'बनवा banva तयार tayar');
kw('YES', 'होय hoy बरोबर barobar');
kw('NO', 'नाही चूक chuk चुकीचं चुकीचे chukicha');
kw('OF', 'कडे kade चा ची चे सोबत sobat');
kw('SE', 'कडून kadun');
kw('NAAM', 'नाव naav nav');
kw('KUL', 'एकूण ekun सगळं sagla');
kw('KUCH', 'काही kahi');
kw('DIN', 'दिवस divas दिवसांचे दिवसांचं दिवसांचा दिवसांची divasanche divasancha');
kw('ROZ', 'दररोज darroj');
kw('PEHLE', 'आधी aadhi adhi');
kw('HAFTA', 'आठवडा आठवड्याचा आठवड्यात aathavda athavda');
kw('MAHINA', 'महिना महिन्याचा महिन्यात mahinya mahinyacha');
kw('HISAAB', 'हिशोब hishob hisob');
kw('SUNAO', 'सांगा sanga ऐकवा aikva');
kw('REPEAT', 'पुन्हा punha');
kw('UNDO', 'काढा kadha काढून kadhun');

kw('COMPLAINT', 'तक्रार takrar अर्ज arj');
kw('SETWORD', 'लावा lava');

// Complaint letter + PIN (all languages)
kw('COMPLAINT', 'शिकायत shikayat shikaayat shikayet complaint complain letter patra पत्र arji अर्जी');
kw('PIN', 'पिन pin');
kw('SETWORD', 'लगाओ लगाइए lagao lagaiye laga बदलो बदलिए badlo badaliye set change new naya नया');

// English (Chrome en-IN, or typed)
kw('KAAM', 'work worked working job');
kw('TAY', 'agreed settled');
kw('MILE', 'got receive');
kw('DIYE', 'gave given');
kw('BAAKI', 'owe owes owed due remaining');
kw('RECORD', 'report');
kw('BANAO', 'make create generate prepare');
kw('NAAM', 'name');
kw('YES', 'correct right yep sure');
kw('NO', 'not wrong incorrect');
kw('UNDO', 'remove undo erase');
kw('SUNAO', 'tell read summary summarise summarize');
kw('REPEAT', 'pardon');
kw('FOR', 'for under');
kw('FROM', 'from');

// Welfare board / work-days statement, union sharing (all languages)
kw('WELFARE', 'वेलफ़ेयर वेलफेयर welfare बोर्ड board कल्याण kalyan मंडळ mandal प्रमाण praman प्रमाणपत्र pramanpatra certificate statement');
kw('SAAL', 'साल saal sal वर्ष varsh वर्षात varshat year');
kw('UNION', 'यूनियन युनियन union संघ sangh संगठन sangathan');
kw('SHARE', 'शेयर शेअर share साझा saajha sajha जोड़ो jodo');
kw('OFF', 'बंद band stop रोको roko');

// Promises: "Ramesh ne bola shanivar ko dega"
kw('PROMISE', 'देगा देंगे देगी दूँगा दूंगा देगें dega denge degi dunga doonga dega देणार denar देईल deil वादा vaada vada वायदा वचन vachan promise promised');
kw('WEEKDAY', 'सोमवार somvar somwar monday मंगलवार मंगळवार mangalvar mangalwar tuesday बुधवार budhvar budhwar wednesday गुरुवार guruvar guruwar बृहस्पतिवार thursday शुक्रवार shukravar shukrawar friday शनिवार shanivar shaniwar saturday रविवार ravivar raviwar इतवार itvaar sunday');
// Marathi says the day in the locative: "सोमवारी देणार".
kw('WEEKDAY', 'सोमवारी somvari मंगळवारी mangalvari बुधवारी budhvari गुरुवारी guruvari शुक्रवारी shukravari शनिवारी shanivari रविवारी ravivari');
kw('TOMORROW', 'उद्या udya tomorrow');
kw('NEXT', 'अगले अगला अगली agle agla agli next पुढच्या pudhchya पुढील pudhil');
kw('TAREEKH', 'तारीख tareekh tarikh तारखेला tarkhela tarikhla');

// Advances and deductions
kw('ADVANCE', 'एडवांस एडवान्स एडव्हान्स advance पेशगी peshgi उचल uchal');
kw('DEDUCT', 'काट काटा काटे काटी kaat kaata kaate kaati कापले कापली कापून kaple kapli katauti कटौती kapat कपात deduct deducted deduction cut');

// Injury / accident
kw('INJURY', 'चोट chot चोटी injury injured hurt accident एक्सीडेंट एक्सिडेंट दुर्घटना durghatna घायल ghayal दुखापत dukhapat जखमी jakhmi');

// Questions about the past
kw('KAHAN', 'कहाँ कहां kahan kahaan kidhar किधर कुठे kuthe where'); // not Roman "kaha": it also means "said"
kw('KAB', 'कब kab केव्हा kevha when');
kw('ENTRY', 'एंट्री entry entries नोंद नोंदी nond nondi');

// Language by voice, help
kw('LANGNAME', 'हिंदी हिन्दी hindi हिंदीत hindit मराठी marathi मराठीत marathit english इंग्लिश angrezi अंग्रेजी अंग्रेज़ी इंग्रजी ingraji इंग्रजीत');
kw('HELP', 'मदद madad मदत madat help');

// Half day, overtime
kw('HALF', 'आधा आधे adha aadha aadhe अर्धा ardha half');
kw('OVERTIME', 'ओवरटाइम ओव्हरटाइम overtime एक्स्ट्रा extra');
kw('HOURS', 'घंटे घंटा ghante ghanta तास taas tas hours hour');
// Piece rate (tiling, plaster, painting): "200 square foot, 15 rupaye foot". A bare "foot" is area,
// as it is said on site; running foot is said in full. Multi-word units are collapsed below.
kw('SQFT', 'sqft ft फुट फूट फीट foot feet fut phoot फुटाला futala');
kw('RFT', 'rft');
kw('PER', 'per प्रति prati');
// The principal employer: "Lodha builder ki site hai", "the site belongs to Godrej"
kw('BUILDER', 'builder बिल्डर बिल्डरची बिल्डरचा बिल्डरकी company कंपनी कंपनीची developer डेवलपर डेव्हलपर belongs owns');
// The skill level the legal minimum depends on: "main mistri hoon", "मी हेल्पर आहे", "I'm a mason"
kw('SKILLED', 'mistri मिस्त्री मिस्तरी mistry kaarigar karigar कारीगर गवंडी gavandi mason carpenter सुतार sutar बढ़ई badhai painter पेंटर plumber प्लंबर electrician इलेक्ट्रीशियन इलेक्ट्रिशियन welder वेल्डर fitter फिटर tiler skilled कुशल kushal');
kw('SEMISKILLED', 'semiskilled अर्धकुशल ardhkushal');
kw('UNSKILLED', 'helper हेल्पर हेल्परच beldar बेलदार बिगारी bigari labourer coolie कुली unskilled अकुशल akushal');
// Lump-sum work: "pura kaam 20000 ka theka", "उक्तं काम", "a contract for 20000"
kw('THEKA', 'theka thekaa theke ठेका ठेके ठेक्याचं ठेक्याचे ठेक्याचा ठेक्यावर ठेक्यात उक्तं उक्ते उक्ता ukta ukte contract lumpsum');
// India Labourline: "helpline pe kya bolun?"
kw('HELPLINE', 'helpline हेल्पलाइन हेल्पलाईन labourline लेबरलाइन लेबरलाईन helplinela हेल्पलाइनला हेल्पलाईनला लेबरलाइनला helplinevar हेल्पलाइनवर');

kw('NO', 'didn didnt');

// Checking a contractor before taking the work: "Mahesh ke saath kaam karun?"
kw('SHOULD', 'करूँ करूं karun karoon करू karu should');
kw('KAISA', 'कैसा कैसी कैसे kaisa kaisi kaise कसा कशी कसे kasa kashi');
kw('TRUST', 'भरोसा bharosa bharose भरोसेमंद bharosemand विश्वास vishwas vishvas trust trustworthy reliable');
// Today's rate at the naka; the legal minimum
kw('RATE', 'रेट rate rates भाव bhav दाम daam dar');
kw('NAKA', 'नाका naka');
kw('SARKARI', 'सरकारी sarkari government govt minimum न्यूनतम nyuntam किमान kimaan legal');
// A note for the family
kw('GHAR', 'घर ghar घरी ghari घरवाले gharwale gharwalon परिवार parivar family home बीवी biwi');
kw('SEND', 'भेजो bhejo भेजना bhejna भेजिए bhejiye पाठवा pathva पाठव pathav send');
// Co-worker witness
kw('WITNESS', 'गवाह gawaah gawah गवाही gawaahi साक्षी saakshi sakshi साक्षीदार sakshidar witness');
kw('THERE', 'वहाँ वहां wahan wahaan तिथे tithe there');
// Welfare-board schemes
kw('YOJANA', 'योजना yojana yojna योजनाएं yojnaen scheme schemes लाभ labh benefit benefits');
// A whole gang: "hum paanch log the, sabko 600 tay"
kw('GANG', 'सबको sabko सबका sabka humsab टोली toli टीम team gang गैंग सगळ्यांना saglyanna everyone everybody crew');
// When a contractor usually pays: "Ramesh kab paise dete hain?"
kw('HABIT', 'देता देते देती deta dete deti देतो deto देतात detat usually aamtaur');
kw('KISDIN', 'kisdin');
// "Chai break": one line about a right
kw('CHAI', 'चाय चाई चाइ चाए chai chaay chay chaye चहा chaha tea haqkibaat');
// "Bank ka SMS aaya": paste or share the credit SMS
kw('SMS', 'sms एसएमएस मैसेज मेसेज message msg संदेश');
// "Pakki baat": the wage agreed at hiring
kw('PAKKI', 'पक्की पक्का पक्कं pakki pakka pakkam deal agreement करार karar');
// A complaint's story: the hearing ("sunwai"), and the end of it
// The gullak: a goal ("bachane hain"), money put aside ("bachaye"), taken out ("nikale")
kw('GOAL', 'बचाना बचाने bachana bachane bachaana bachaane वाचवायचे वाचवायचेत साठवायचे vachvayche sathvayche goal target लक्ष्य lakshya lakshy');
kw('SAVED', 'बचाए बचाये बचाया bachaye bachaya bachaaye bachaaya वाचवले साठवले vachavle vachvle sathavle saved');
kw('GULLAK', 'गुल्लक gullak gulak गल्ला गल्ल्यात galla बचत बचतीत बचतीतून bachat savings saving piggy');
kw('WITHDRAW', 'निकाले निकाला निकाली nikale nikala nikaale काढले kadhle withdrew withdraw');
kw('COMPLAINT', 'तक्रारीचं तक्रारीचे तक्रारीचा तक्रारीची तक्रारीबद्दल takrarich takraricha takrariche');
kw('HEARING', 'सुनवाई सुनवायी सुनावणी sunwai sunvai sunwaai sunavni sunavani hearing peshi पेशी');
kw('CLOSED', 'फ़ैसला फैसला faisla faisala निकाल nikal nikaal ख़त्म खत्म khatam khatm settled resolved closed won जीत jeet jeete jinkla जिंकलो');
// "Ramesh bol raha hai sirf 500 baaki hai": the contractor's own number
kw('CLAIM', 'कहता कहते कह रहा keh kehta kehte kahta bolta bolte bol rahe raha says said claims सिर्फ़ सिर्फ sirf only म्हणतो म्हणतात म्हणाला mhanto mhanala फक्त fakt fakta');
// A head count: "paanch log", "पाच जण", "five people"
kw('LOG', 'लोग log जण jan जणं people log men');
// "Ramesh se kaise baat karun?", "paise kaise maangun?"
kw('MAANG', 'माँगूँ मांगूं माँगू मांगू maangun mangun maangu mangu माँगना maangna मागू magu maagu मागायचे magayche');
kw('BAAT', 'बात baat बोलूँ बोलूं bolun bolu');

// Multi-word phrases collapsed before tokenising.
const PHRASES: Array<[RegExp, string]> = [
  [/\bbana do\b|\bbana dijiye\b|\bbana dena\b|बना दो|बना दीजिए|बना दीजिये/g, 'banao'],
  [/\bde diye\b|\bde diya\b|\bde di\b|दे दिए|दे दिये|दे दिया|दे दी/g, 'diye'],
  [/\bsahi hai\b|सही है|\btheek hai\b|ठीक है|बरोबर आहे/g, 'sahi'],
  [/\bhata do\b|\bhata dijiye\b|\bmita do\b|हटा दो|हटा दीजिए|मिटा दो|काढून टाका/g, 'hatao'],
  [/\bphir se\b|\bfir se\b|फिर से|फिरसे|\bek baar aur\b|एक बार और|\bkya bola\b|क्या बोला|\bsamajh nahi aaya\b|\bsamjha nahi\b|समझ नहीं आया|समझा नहीं|\bsay again\b/g, 'dobara'],
  [/\bkam se kam\b|कम से कम|\bminimum wage\b|किमान वेतन/g, 'nyuntam'],
  [/\bsab ko\b|सब को|\bhum sab\b|हम सब|\bhum log\b|हम लोग|\bsab log\b|सब लोग|\ball of us\b|आम्ही सगळे/g, 'humsab'],
  [/\bhaq ki baat\b|हक़ की बात|हक की बात|हक्काची गोष्ट/g, 'haqkibaat'],
  [/\bkis din\b|किस दिन|\bkaun se din\b|कौन से दिन|\bwhich day\b|कोणत्या दिवशी/g, 'kisdin'],
  [/\bhow (do|should|can) i ask\b|\bhow to ask\b/g, 'kaise maangun'],
  [/\bhow much\b/g, 'kitna'],
  [/\bhow many\b/g, 'kitna'],
  [/\bkya kya kar sakte ho\b|\bkya kar sakte ho\b|क्या क्या कर सकते हो|क्या कर सकते हो|काय काय करू शकता|काय करू शकता|\bwhat can you do\b/g, 'madad'],
  [/\bper day\b|\ba day\b|\beach day\b|\bevery day\b/g, 'roz'],
  [/\blabou?r line\b|लेबर लाइन|लेबर लाईन|\bhelp line\b|हेल्प लाइन/g, 'helpline'],
  [/\bsemi[ -]?skilled\b|अर्ध[ -]कुशल|\bardh[ -]?kushal\b|\baadha mistri\b|आधा मिस्त्री/g, 'semiskilled'],
  [/\brunning (foot|feet|fut|phoot)\b|\br\.?\s?ft\b|रनिंग (फुट|फूट|फीट)/g, 'rft'],
  [/\bsq\.?\s?(ft|feet|foot)\b|\bsquare (foot|feet|fit|fut|phoot)\b|स्क्वेयर (फुट|फूट|फीट)|स्क्वायर (फुट|फूट|फीट)|स्क्वेअर (फुट|फूट|फीट)|स्क्वेर (फुट|फूट|फीट)|चौरस (फुट|फूट|फीट)|वर्ग (फुट|फूट|फीट)|\bchauras (foot|fut|phoot)\b/g, 'sqft'],
];

/** Words that are never names: fillers, pronouns, auxiliaries. */
const STOP = new Set(
  [
    'hai', 'he', 'hain', 'hua', 'hue', 'hui', 'huaa', 'tha', 'the', 'thi', 'aur', 'or', 'and', 'ko', 'bhi',
    'main', 'mai', 'maine', 'mujhe', 'mera', 'meri', 'mere', 'hum', 'humne', 'hamne', 'humko', 'aap', 'aapka',
    'unhone', 'usne', 'wo', 'woh', 'vo', 'ye', 'yeh', 'is', 'us', 'aaj', 'abhi', 'hoon', 'hu', 'hun',
    'bhai', 'ji', 'seth', 'saheb', 'sahab', 'babu', 'please', 'to', 'toh', 'a', 'of', 'mila', 'mile',
    'kar', 'karo', 'kariye', 'bolo', 'boliye', 'dena', 'dene', 'lena', 'liya', 'diya', 'har', 'wala', 'wali',
    'pichhle', 'pichhli', 'pichla', 'pichli', 'pichle', 'last', 'aakhri', 'akhri', 'galti', 'ho', 'gayi', 'gaya', 'entry',
    'है', 'हैं', 'हुआ', 'हुए', 'हुई', 'था', 'थे', 'थी', 'और', 'को', 'भी', 'मैं', 'मैंने', 'मुझे', 'मेरा', 'मेरी',
    'मेरे', 'हम', 'हमने', 'आप', 'उन्होंने', 'उसने', 'वो', 'वह', 'ये', 'यह', 'अभी', 'हूं', 'हूँ', 'हर', 'इस',
    'भाई', 'जी', 'सेठ', 'साहब', 'बाबू', 'तो', 'कर', 'करो', 'करिए', 'बोलो', 'देना', 'लेना', 'गई', 'गया', 'हो',
    'लिया', 'एंट्री', 'पिछले', 'पिछली', 'पिछला', 'आखिरी', 'आख़िरी', 'गलती', 'वाली', 'वाला',
    // Marathi
    'आहे', 'आहेत', 'मी', 'मला', 'माझं', 'माझा', 'माझी', 'माझे', 'तुम्ही', 'आणि', 'पण', 'होते', 'होता',
    'झालं', 'झाले', 'झाला', 'नोंद', 'या', 'शेवटची', 'शेवटचे', 'शेवटचा', 'शेवट', 'मागच्या', 'मागचे', 'करा',
    'aahe', 'mi', 'majha', 'maza', 'mazha', 'zala', 'zale', 'jhala', 'nond', 'ya', 'kara', 'shevatchi', 'shevatche', 'shevat',
    // English
    'i', 'im', 'ive', 'my', 'an', 'at', 'in', 'on', 'was', 'were', 'did', 'does', 'have', 'has', 'had', 'he', 'she',
    'it', 'they', 'them', 'you', 'your', 'what', 'much', 'this', 'that', 'there', 'but', 'with', 'by', 'about',
    'all', 'want', 'would', 'like', 'can', 'could', 'will', 'just', 'still', 'so', 's', 'mr', 'sir',
  ].map(normalizeChars),
);

export const HONORIFICS = new Set(['ji', 'bhai', 'bhau', 'seth', 'saheb', 'sahab', 'babu', 'जी', 'भाई', 'भाऊ', 'सेठ', 'साहब', 'बाबू'].map(normalizeChars));

export function isStopWord(w: string): boolean {
  return STOP.has(w);
}

/** Marathi fuses case markers onto names: रमेशकडे, रमेशकडून, रमेशने, रमेशचा. */
const SUFFIXES: Array<[string, number]> = [
  ['कडून', 3], ['कडे', 3], ['सोबत', 3], ['ने', 3], ['चा', 3], ['ची', 3], ['चे', 3], ['kadun', 3], ['kade', 3], ['sobat', 3],
];

/** "साडेसहाशे" = साडे + सहाशे (650), written as one word. */
const FUSED_PREFIX = ['साडे', 'साढ़े', 'साढे', 'sade', 'saade', 'sadhe'];

function splitSuffix(w: string): string[] {
  if (LEXICON.has(w) || isNumberWord(w) || STOP.has(w)) return [w];
  for (const pre of FUSED_PREFIX) {
    if (w.startsWith(pre) && w.length > pre.length && isNumberWord(w.slice(pre.length))) return [pre, w.slice(pre.length)];
  }
  for (const [suf, minStem] of SUFFIXES) {
    if (!w.endsWith(suf)) continue;
    const stem = w.slice(0, -suf.length);
    if (Array.from(stem).length < minStem) continue;
    // Never split a Roman word with a Devanagari suffix or vice versa.
    if (hasDevanagari(suf) !== hasDevanagari(stem)) continue;
    return [stem, suf];
  }
  return [w];
}

export interface Normalized {
  tokens: Token[];
  question: boolean;
  text: string;
}

export function normalize(input: string): Normalized {
  const question = /[?？]/.test(input);
  let s = normalizeChars(input);
  s = s.replace(/(\d),(?=\d)/g, '$1'); // 1,350 → 1350
  s = s.replace(/₹\s*/g, ' rs '); // ₹650 → rs 650
  s = s.replace(/(\d)(rs|rupaye|rupees)\b/g, '$1 $2');
  for (const [re, rep] of PHRASES) s = s.replace(re, rep);
  // Strip punctuation (keep letters of any script, digits, decimal points inside numbers)
  s = s.replace(/[।॥]/g, ' '); // danda
  s = s.replace(/(\d)\.(\d)/g, '$1\u0000$2');
  s = s.replace(/[^\p{L}\p{M}\p{N}\u0000\s]/gu, ' ');
  s = s.replace(/\u0000/g, '.');
  const words = s.split(/\s+/).filter(Boolean).flatMap(splitSuffix);

  const tokens: Token[] = [];
  for (let i = 0; i < words.length; ) {
    const w = words[i];
    const lexKw = LEXICON.get(w);
    // "do" is a number unless it is part of a phrase handled above.
    if (lexKw === undefined) {
      const n = readNumber(words, i);
      if (n) {
        tokens.push({ kind: 'num', value: n.value, raw: words.slice(i, i + n.length).join(' ') });
        i += n.length;
        continue;
      }
      tokens.push({ kind: 'word', roman: hasDevanagari(w) ? devaToRoman(w) : w, raw: w });
    } else {
      tokens.push({ kind: 'kw', kw: lexKw, raw: w });
    }
    i++;
  }
  return { tokens, question, text: words.join(' ') };
}

export function hasKw(tokens: Token[], k: Keyword): boolean {
  return tokens.some((t) => t.kind === 'kw' && t.kw === k);
}

export function isKw(t: Token | undefined, ...ks: Keyword[]): boolean {
  return t !== undefined && t.kind === 'kw' && ks.includes(t.kw);
}

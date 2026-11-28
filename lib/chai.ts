// "Haq ki baat, chai ke saath": one short line about a worker's rights, a new one each day. Pure.
// Plain, practical and true for construction work in Maharashtra; never legal advice beyond the line.

import type { Bilingual } from './dialog/replies';
import type { Lang } from './types';

const HI: Bilingual[] = [
  { deva: 'काम किया तो दाम मिलेगा, लिख के रखो तो नाम मिलेगा।', roman: 'Kaam kiya to daam milega, likh ke rakho to naam milega.' },
  { deva: 'जो तय हुआ वही माँगो, पहले दिन ही बात पक्की बाँधो।', roman: 'Jo tay hua wahi maango, pehle din hi baat pakki baandho.' },
  { deva: 'ख़ाली काग़ज़ पर अँगूठा मत लगाओ, पहले पढ़वाओ, फिर हाथ बढ़ाओ।', roman: 'Khaali kaagaz par angootha mat lagao, pehle padhwao, phir haath badhao.' },
  { deva: 'हेलमेट और जूता हक़ तुम्हारा, माँगो बिना डरे दोबारा।', roman: 'Helmet aur joota haq tumhara, maango bina dare dobara.' },
  { deva: 'नब्बे दिन का काम लिखवाओ, बोर्ड से अपना कार्ड बनवाओ।', roman: 'Nabbe din ka kaam likhwao, board se apna card banwao.' },
  { deva: 'औरत हो या मर्द, काम बराबर, तो दाम भी हो बराबर।', roman: 'Aurat ho ya mard, kaam barabar, to daam bhi ho barabar.' },
  { deva: 'ओवरटाइम किया तो दुगना पैसा, क़ानून कहता है ऐसा।', roman: 'Overtime kiya to dugna paisa, kanoon kehta hai aisa.' },
  { deva: 'अकेले बोलो तो सुनी न जाए, साथ मिलो तो आवाज़ बन जाए।', roman: 'Akele bolo to suni na jaaye, saath milo to awaaz ban jaaye.' },
  { deva: 'चोट लगे तो छुपाओ मत, पर्ची रखो, घबराओ मत।', roman: 'Chot lage to chhupao mat, parchi rakho, ghabrao mat.' },
  { deva: 'बच्चों का काम है पढ़ना-लिखना, साइट पर उनको मत रखना।', roman: 'Bachchon ka kaam hai padhna-likhna, site par unko mat rakhna.' },
  { deva: 'वादा लिखो, दिन भी लिखो, भूलने का मौक़ा मत दो।', roman: 'Vaada likho, din bhi likho, bhoolne ka mauka mat do.' },
  { deva: 'पानी, छाया साइट पर चाहिए, माँगने में शर्म न कीजिए।', roman: 'Paani, chhaaya site par chahiye, maangne mein sharm na kijiye.' },
  { deva: 'सरकारी रेट से कम मिले तो, लिख के रखो, चुप न रहो।', roman: 'Sarkari rate se kam mile to, likh ke rakho, chup na raho.' },
  { deva: 'हफ़्ते का हिसाब हर हफ़्ते, वरना पैसे उड़ें जैसे पत्ते।', roman: 'Hafte ka hisaab har hafte, warna paise udein jaise patte.' },
  { deva: 'पहचान पत्र पास रखो, अपना नाम और काम साथ रखो।', roman: 'Pehchaan patra paas rakho, apna naam aur kaam saath rakho.' },
  { deva: 'पैसा काटा? पूछो क्यों, लिख लो कितना, कब और क्यों।', roman: 'Paisa kaata? Poochho kyon, likh lo kitna, kab aur kyon.' },
  { deva: 'हक़ माँगना गुनाह नहीं, शिकायत करना पाप नहीं।', roman: 'Haq maangna gunaah nahi, shikayat karna paap nahi.' },
  { deva: 'एक-एक दिन जोड़ के देखो, मेहनत की दीवार को देखो।', roman: 'Ek-ek din jod ke dekho, mehnat ki deewar ko dekho.' },
  { deva: 'यूनियन में नाम लिखाओ, अकेले में मत घबराओ।', roman: 'Union mein naam likhao, akele mein mat ghabrao.' },
  { deva: 'पैसा आज का आज गिनाओ, ग़लती हो तो तुरंत बताओ।', roman: 'Paisa aaj ka aaj ginao, galti ho to turant batao.' },
  // Code on Wages, 2019, s. 17(1)(i): a worker engaged on a daily basis is paid at the end of the shift.
  { deva: 'दिहाड़ी का दाम उसी शाम: शिफ़्ट ख़त्म होते ही, यही क़ानून।', roman: 'Dihaadi ka daam usi shaam: shift khatm hote hi, yahi kanoon.' },
];

const MR: Bilingual[] = [
  { deva: 'काम केलं तर दाम मिळेल, लिहून ठेवलं तर नाव टिकेल।', roman: 'Kaam kela tar daam milel, lihun thevla tar naav tikel.' },
  { deva: 'ठरलं जे ते आधी ठरवा, पहिल्या दिवशीच शब्द पक्का करा।', roman: 'Tharla je te aadhi tharva, pahilya divashich shabda pakka kara.' },
  { deva: 'कोऱ्या कागदावर अंगठा नको, आधी वाचून घ्या, मग सही करा।', roman: 'Korya kagdavar angatha nako, aadhi vachun ghya, mag sahi kara.' },
  { deva: 'हेल्मेट, बूट हा हक्क तुमचा, मागायला लाजू नका जरा।', roman: 'Helmet, boot ha hakka tumcha, magayla laju naka jara.' },
  { deva: 'नव्वद दिवसांचं काम नोंदवा, मंडळाचं कार्ड बनवा।', roman: 'Navvad divasancha kaam nondva, mandalacha card banva.' },
  { deva: 'स्त्री असो वा पुरुष, काम सारखं तर दाम सारखं।', roman: 'Stree aso va purush, kaam sarkha tar daam sarkha.' },
  { deva: 'एकटा बोलला तर ऐकत नाही कोणी, सगळे मिळून बोललो तर ऐकतो प्रत्येकजण।', roman: 'Ekta bolla tar aikat nahi koni, sagle milun bollo tar aikto pratyekjan.' },
  { deva: 'दुखापत झाली तर लपवू नका, चिठ्ठी जपा, घाबरू नका।', roman: 'Dukhapat jhali tar lapvu naka, chitthi japa, ghabru naka.' },
  { deva: '"उद्या देतो" म्हणाले तर लिहून ठेवा, वचनाचा दिवस लक्षात ठेवा।', roman: '"Udya deto" mhanale tar lihun theva, vachanacha divas lakshat theva.' },
  { deva: 'सरकारी दरापेक्षा कमी मिळालं, तर लिहून ठेवा, गप्प बसू नका।', roman: 'Sarkari darapeksha kami milala, tar lihun theva, gapp basu naka.' },
  { deva: 'मुलांचं काम शाळेत जाणं, साइटवर नको त्यांचं राबणं।', roman: 'Mulancha kaam shalet jana, sitevar nako tyancha rabna.' },
  { deva: 'पाणी, सावली साइटवर हवी, मागायला लाज कशाला हवी।', roman: 'Paani, savli sitevar havi, magayla laaj kashala havi.' },
  { deva: 'आठवड्याचा हिशोब आठवड्याला, नाहीतर पैसा जातो वाऱ्याला।', roman: 'Aathavdyacha hishob aathavdyala, nahitar paisa jato varyala.' },
  { deva: 'पैसे कापले? विचारा का, किती आणि केव्हा, लिहून ठेवा जरा।', roman: 'Paise kaple? Vichara ka, kiti ani kevha, lihun theva jara.' },
  { deva: 'हक्क मागणं गुन्हा नाही, तक्रार करणं पाप नाही।', roman: 'Hakka magna gunha nahi, takrar karna paap nahi.' },
  { deva: 'एकेक दिवस जोडत जा, मेहनतीची भिंत बघत जा।', roman: 'Ekek divas jodat ja, mehnatichi bhint baghat ja.' },
  { deva: 'रोजंदारीचा दाम त्याच संध्याकाळी: शिफ्ट संपताच, असा कायदा।', roman: 'Rojandaricha daam tyach sandhyakali: shift samptach, asa kayda.' },
];

/** English: the Hindi line stays underneath in captions. */
const EN_TEXT: string[] = [
  'Work done means money due; write it down and it stays true.',
  'Ask for exactly what was agreed, and settle it on day one.',
  'Never thumbprint a blank paper; have it read to you first.',
  'A helmet and boots are your right; ask again, without fear.',
  'Record ninety days of work, and get your welfare board card.',
  'Woman or man, the same work means the same pay.',
  'Overtime is paid at double the rate; that is the law.',
  'One voice alone goes unheard; together it becomes a voice.',
  'If you get hurt, don’t hide it; keep the doctor’s note.',
  'Children belong in school, not on a building site.',
  'Write down the promise and the day, so it can’t be forgotten.',
  'Drinking water and shade at the site are your right; ask for them.',
  'Paid below the legal rate? Write it down; don’t stay quiet.',
  'Settle the week’s account every week, or the money blows away.',
  'Keep your ID with you: your name and your work, together.',
  'Money cut? Ask why, and write down how much, when and why.',
  'Asking for your rights is no crime; complaining is no sin.',
  'Add up your days one by one, and look at the wall you built.',
  'Join the union; you are not alone.',
  'Count your money the same day, and speak up at once if it’s wrong.',
  'A day’s wage is due that evening: the law says daily workers are paid at the end of the shift.',
];

/** Lines for a language (English pairs with the Hindi line). */
export function chaiLines(lang: Lang): Bilingual[] {
  if (lang === 'mr') return MR;
  if (lang === 'en') return HI.map((h, i) => ({ deva: h.deva, roman: EN_TEXT[i] ?? h.roman }));
  return HI;
}

/** A new line each day; asking again in the same call gives the next one. */
export function chaiLine(lang: Lang, today: string, nth = 0): Bilingual {
  const lines = chaiLines(lang);
  const day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  return lines[(((day + nth) % lines.length) + lines.length) % lines.length];
}

"""Display labels for categories and deities in the four app languages (en, hi, gu, hinglish). Plain names of well-known terms; the
Gujarati/Hindi spellings have NOT been reviewed by a native reviewer (noted in the report)."""
CATEGORIES = {  # id: (en, hi, gu, hinglish, sort)
 "naam_jaap": ("Naam Jaap", "नाम जाप", "નામ જાપ", "Naam Jaap", 10), "mantra": ("Mantra", "मंत्र", "મંત્ર", "Mantra", 20), "mahamantra": ("Mahamantra", "महामंत्र", "મહામંત્ર", "Mahamantra", 30),
 "aarti": ("Aarti", "आरती", "આરતી", "Aarti", 40), "chalisa": ("Chalisa", "चालीसा", "ચાલીસા", "Chalisa", 50), "stotra": ("Stotra", "स्तोत्र", "સ્તોત્ર", "Stotra", 60),
 "ashtakam": ("Ashtakam", "अष्टकम्", "અષ્ટકમ્", "Ashtakam", 70), "shlokas": ("Shlokas", "श्लोक", "શ્લોક", "Shlok", 80), "sahasranama": ("Sahasranama", "सहस्रनाम", "સહસ્રનામ", "Sahasranaam", 90),
 "bhajan": ("Bhajan", "भजन", "ભજન", "Bhajan", 100), "vedic_chant": ("Vedic Chant", "वैदिक मंत्र", "વૈદિક મંત્ર", "Vaidik Mantra", 110), "daily_prayer": ("Daily Prayer", "दैनिक प्रार्थना", "દૈનિક પ્રાર્થના", "Daily Prarthana", 120),
 "shanti_path": ("Shanti Path", "शांति पाठ", "શાંતિ પાઠ", "Shanti Path", 130), "braj_ras": ("Braj Ras", "ब्रज रस", "વ્રજ રસ", "Braj Ras", 140), "dhun": ("Dhun", "धुन", "ધૂન", "Dhun", 150), "meditation": ("Meditation", "ध्यान", "ધ્યાન", "Dhyaan", 160)}
DEITIES = {
 "radha": ("Radha", "राधा", "રાધા", "Radha", 10), "krishna": ("Krishna", "कृष्ण", "કૃષ્ણ", "Krishna", 20), "banke_bihari": ("Banke Bihari", "बांके बिहारी", "બાંકે બિહારી", "Banke Bihari", 30),
 "shrinathji": ("Shrinathji", "श्रीनाथजी", "શ્રીનાથજી", "Shrinathji", 40), "govardhan": ("Govardhan", "गोवर्धन", "ગોવર્ધન", "Govardhan", 50), "yamuna": ("Yamuna", "यमुना", "યમુના", "Yamuna", 60),
 "tulsi": ("Tulsi", "तुलसी", "તુલસી", "Tulsi", 70), "jagannath": ("Jagannath", "जगन्नाथ", "જગન્નાથ", "Jagannath", 80), "khatu_shyam": ("Khatu Shyam", "खाटू श्याम", "ખાટુ શ્યામ", "Khatu Shyam", 90),
 "ram": ("Ram", "राम", "રામ", "Ram", 100), "sita": ("Sita", "सीता", "સીતા", "Sita", 110), "hanuman": ("Hanuman", "हनुमान", "હનુમાન", "Hanuman", 120), "shiva": ("Shiva", "शिव", "શિવ", "Shiv", 130),
 "parvati": ("Parvati", "पार्वती", "પાર્વતી", "Parvati", 140), "ganesha": ("Ganesha", "गणेश", "ગણેશ", "Ganesh", 150), "vishnu": ("Vishnu", "विष्णु", "વિષ્ણુ", "Vishnu", 160), "lakshmi": ("Lakshmi", "लक्ष्मी", "લક્ષ્મી", "Lakshmi", 170),
 "durga": ("Durga", "दुर्गा", "દુર્ગા", "Durga", 180), "kali": ("Kali", "काली", "કાળી", "Kali", 190), "saraswati": ("Saraswati", "सरस्वती", "સરસ્વતી", "Saraswati", 200), "gayatri": ("Gayatri", "गायत्री", "ગાયત્રી", "Gayatri", 210),
 "surya": ("Surya", "सूर्य", "સૂર્ય", "Surya", 220), "shani": ("Shani", "शनि", "શનિ", "Shani", 230), "other": ("General", "सामान्य", "સામાન્ય", "General", 999)}

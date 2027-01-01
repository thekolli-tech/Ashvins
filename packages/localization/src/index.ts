import type { SupportedLocale } from '@g-health/shared-types';

export const messages = {
  en: {
    brand: {
      name: 'Jiya One',
      tagline: 'Care, connected.',
      poweredBy: 'Powered by Genemax',
    },
    home: {
      today: 'Today',
      medicines: 'Medicines',
      appointments: 'Appointments',
      reports: 'Health Vault',
      askSkydive: 'Ask Jiva',
      needHelp: 'Need Help',
      greeting: 'Your care, all in one place.',
      offlineNotice: 'You appear to be offline. Saved reminders remain available on this device.',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'You have a scheduled reminder. Open Jiya One to view the details.',
      taken: 'Taken',
      skipped: 'Skipped',
      later: 'Later',
      missed: 'Missed',
      empty: 'No reminders scheduled right now.',
      forceStopNotice:
        'Note: Force-stopping Jiya One in Android settings can pause alarms until you reopen the app.',
    },
    medicines: {
      title: 'Medicines',
      add: 'Add medicine plan',
      empty: 'No medicine plans added yet.',
      providerIssued: 'Provider-issued',
      patientEntered: 'Patient-entered',
    },
    appointments: {
      title: 'Appointments',
      add: 'Add appointment',
      empty: 'No upcoming appointments.',
      cancel: 'Cancel',
    },
    vault: {
      title: 'Health Vault',
      empty: 'No health documents stored yet.',
      privateNotice: 'All records are stored privately and shared only with your explicit consent.',
    },
    skydive: {
      title: 'Ask Jiva',
      placeholder: 'Ask about your records, appointments, or app help…',
      send: 'Ask',
      disclaimer:
        'Jiva explains records and helps coordinate care. It does not diagnose, prescribe, or change doses.',
    },
    safety: {
      emergencyNotice:
        'Jiya One is not an emergency response service. Call local emergency services immediately in an urgent situation.',
      needHelpTitle: 'Need Help',
    },
    guardian: {
      title: 'Family Care',
      connectedPatients: 'Connected Patients',
      invitations: 'Invitations',
      carePlan: 'Shared Care Plan',
      checkins: 'Daily Check-ins',
      permissions: 'Sharing Permissions',
      settings: 'Settings',
      notShared: 'Not shared by patient',
      noPatients: 'No connected patients yet.',
      noteLabel: 'Guardian-entered note (not a provider instruction)',
      missedReminderNotice:
        'A missed reminder is not proof that medication was not taken. Check in kindly with the patient.',
    },
  },
  kn: {
    brand: {
      name: 'ಜಿಯಾ ಒನ್',
      tagline: 'ಆರೈಕೆ, ಸಂಪರ್ಕಿತ.',
      poweredBy: 'ಜೆನೆಮ್ಯಾಕ್ಸ್ ನಿಂದ ಚಾಲಿತ',
    },
    home: {
      today: 'ಇಂದು',
      medicines: 'ಔಷಧಗಳು',
      appointments: 'ಭೇಟಿಗಳು',
      reports: 'ಹೆಲ್ತ್ ವಾಲ್ಟ್',
      askSkydive: 'ಜೀವ ಕೇಳಿ',
      needHelp: 'ಸಹಾಯ ಬೇಕೇ',
      greeting: 'ನಿಮ್ಮ ಆರೈಕೆ, ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.',
      offlineNotice: 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಉಳಿಸಿದ ಜ್ಞಾಪನೆಗಳು ಈ ಸಾಧನದಲ್ಲಿ ಲಭ್ಯವಿವೆ.',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'ನಿಮಗೆ ನಿಗದಿತ ಜ್ಞಾಪನೆ ಇದೆ. ವಿವರಗಳನ್ನು ನೋಡಲು Jiya One ತೆರೆಯಿರಿ.',
      taken: 'ತೆಗೆದುಕೊಂಡೆ',
      skipped: 'ಬಿಟ್ಟುಬಿಟ್ಟೆ',
      later: 'ನಂತರ',
      missed: 'ತಪ್ಪಿದೆ',
      empty: 'ಈಗ ಯಾವುದೇ ಜ್ಞಾಪನೆಗಳಿಲ್ಲ.',
      forceStopNotice:
        'ಸೂಚನೆ: Android ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ Jiya One ಫೋರ್ಸ್-ಸ್ಟಾಪ್ ಮಾಡಿದರೆ ಅಲಾರಂಗಳು ನಿಲ್ಲಬಹುದು.',
    },
    medicines: {
      title: 'ಔಷಧಗಳು',
      add: 'ಔಷಧ ಯೋಜನೆ ಸೇರಿಸಿ',
      empty: 'ಇನ್ನೂ ಯಾವುದೇ ಔಷಧ ಯೋಜನೆಗಳಿಲ್ಲ.',
      providerIssued: 'ವೈದ್ಯರು ನೀಡಿದ್ದು',
      patientEntered: 'ರೋಗಿ ಸೇರಿಸಿದ್ದು',
    },
    appointments: {
      title: 'ಭೇಟಿಗಳು',
      add: 'ಭೇಟಿ ಸೇರಿಸಿ',
      empty: 'ಮುಂಬರುವ ಭೇಟಿಗಳಿಲ್ಲ.',
      cancel: 'ರದ್ದುಮಾಡಿ',
    },
    vault: {
      title: 'ಹೆಲ್ತ್ ವಾಲ್ಟ್',
      empty: 'ಇನ್ನೂ ಯಾವುದೇ ದಾಖಲೆಗಳಿಲ್ಲ.',
      privateNotice: 'ಎಲ್ಲಾ ದಾಖಲೆಗಳು ಖಾಸಗಿಯಾಗಿವೆ ಮತ್ತು ನಿಮ್ಮ ಒಪ್ಪಿಗೆಯಿಂದ ಮಾತ್ರ ಹಂಚಲಾಗುತ್ತದೆ.',
    },
    skydive: {
      title: 'ಜೀವ ಕೇಳಿ',
      placeholder: 'ನಿಮ್ಮ ವರದಿಗಳು, ಭೇಟಿಗಳು ಅಥವಾ ಆಪ್ ಸಹಾಯದ ಬಗ್ಗೆ ಕೇಳಿ…',
      send: 'ಕೇಳಿ',
      disclaimer:
        'ಜೀವ ದಾಖಲೆಗಳನ್ನು ವಿವರಿಸುತ್ತದೆ ಮತ್ತು ಆರೈಕೆಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ. ಇದು ರೋಗನಿರ್ಣಯ ಅಥವಾ ಔಷಧ ಬದಲಾವಣೆ ಮಾಡುವುದಿಲ್ಲ.',
    },
    safety: {
      emergencyNotice:
        'ಜಿಯಾ ಒನ್ ತುರ್ತು ಸೇವೆ ಅಲ್ಲ. ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ ತಕ್ಷಣ ಸ್ಥಳೀಯ ತುರ್ತು ಸೇವೆಗೆ ಕರೆ ಮಾಡಿ.',
      needHelpTitle: 'ಸಹಾಯ ಬೇಕೇ',
    },
    guardian: {
      title: 'ಕುಟುಂಬ ಆರೈಕೆ',
      connectedPatients: 'ಸಂಪರ್ಕಿತ ರೋಗಿಗಳು',
      invitations: 'ಆಹ್ವಾನಗಳು',
      carePlan: 'ಹಂಚಿದ ಆರೈಕೆ ಯೋಜನೆ',
      checkins: 'ದೈನಂದಿನ ಚೆಕ್-ಇನ್',
      permissions: 'ಹಂಚಿಕೆ ಅನುಮತಿಗಳು',
      settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
      notShared: 'ರೋಗಿಯಿಂದ ಹಂಚಲಾಗಿಲ್ಲ',
      noPatients: 'ಇನ್ನೂ ಯಾವುದೇ ಸಂಪರ್ಕಿತ ರೋಗಿಗಳಿಲ್ಲ.',
      noteLabel: 'ಪೋಷಕರು ಸೇರಿಸಿದ ಟಿಪ್ಪಣಿ (ವೈದ್ಯರ ಸೂಚನೆ ಅಲ್ಲ)',
      missedReminderNotice:
        'ತಪ್ಪಿದ ಜ್ಞಾಪನೆಯು ಔಷಧ ತೆಗೆದುಕೊಳ್ಳಲಿಲ್ಲ ಎಂಬುದಕ್ಕೆ ಪುರಾವೆಯಲ್ಲ. ರೋಗಿಯೊಂದಿಗೆ ದಯೆಯಿಂದ ವಿಚಾರಿಸಿ.',
    },
  },
  te: {
    brand: {
      name: 'జియా వన్',
      tagline: 'సంరక్షణ, అనుసంధానం.',
      poweredBy: 'జెనెమ్యాక్స్ ద్వారా',
    },
    home: {
      today: 'ఈరోజు',
      medicines: 'మందులు',
      appointments: 'అపాయింట్‌మెంట్లు',
      reports: 'హెల్త్ వాల్ట్',
      askSkydive: 'జీవను అడగండి',
      needHelp: 'సహాయం కావాలి',
      greeting: 'మీ సంరక్షణ, ఒకే చోట.',
      offlineNotice: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. సేవ్ చేసిన రిమైండర్‌లు ఈ పరికరంలో అందుబాటులో ఉన్నాయి.',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'మీకు షెడ్యూల్ చేసిన రిమైండర్ ఉంది. వివరాల కోసం Jiya One తెరవండి.',
      taken: 'వేసుకున్నాను',
      skipped: 'వదిలేశాను',
      later: 'తరువాత',
      missed: 'తప్పింది',
      empty: 'ప్రస్తుతం రిమైండర్‌లు లేవు.',
      forceStopNotice: 'గమనిక: Android సెట్టింగ్‌లలో Jiya One ఫోర్స్-స్టాప్ చేస్తే అలారాలు ఆగవచ్చు.',
    },
    medicines: {
      title: 'మందులు',
      add: 'మందుల ప్లాన్ జోడించండి',
      empty: 'ఇంకా మందుల ప్లాన్‌లు జోడించలేదు.',
      providerIssued: 'డాక్టర్ ఇచ్చినది',
      patientEntered: 'రోగి నమోదు చేసినది',
    },
    appointments: {
      title: 'అపాయింట్‌మెంట్లు',
      add: 'అపాయింట్‌మెంట్ జోడించండి',
      empty: 'రాబోయే అపాయింట్‌మెంట్లు లేవు.',
      cancel: 'రద్దు చేయండి',
    },
    vault: {
      title: 'హెల్త్ వాల్ట్',
      empty: 'ఇంకా ఆరోగ్య పత్రాలు సేవ్ చేయలేదు.',
      privateNotice: 'అన్ని రికార్డులు ప్రైవేట్‌గా ఉంటాయి మరియు మీ అనుమతితో మాత్రమే షేర్ అవుతాయి.',
    },
    skydive: {
      title: 'జీవను అడగండి',
      placeholder: 'మీ రికార్డులు, అపాయింట్‌మెంట్లు లేదా యాప్ సహాయం గురించి అడగండి…',
      send: 'అడగండి',
      disclaimer:
        'జీవ రికార్డులను వివరిస్తుంది మరియు సంరక్షణలో సహాయపడుతుంది. ఇది రోగ నిర్ధారణ లేదా మందుల మార్పు చేయదు.',
    },
    safety: {
      emergencyNotice:
        'జియా వన్ అత్యవసర సేవ కాదు. అత్యవసర పరిస్థితిలో వెంటనే 108 లేదా 112కు కాల్ చేయండి.',
      needHelpTitle: 'సహాయం కావాలి',
    },
    guardian: {
      title: 'కుటుంబ సంరక్షణ',
      connectedPatients: 'అనుసంధానిత రోగులు',
      invitations: 'ఆహ్వానాలు',
      carePlan: 'షేర్ చేసిన కేర్ ప్లాన్',
      checkins: 'రోజువారీ చెక్-ఇన్‌లు',
      permissions: 'షేరింగ్ అనుమతులు',
      settings: 'సెట్టింగ్‌లు',
      notShared: 'రోగి షేర్ చేయలేదు',
      noPatients: 'ఇంకా అనుసంధానిత రోగులు లేరు.',
      noteLabel: 'సంరక్షకులు నమోదు చేసిన గమనిక (వైద్య సూచన కాదు)',
      missedReminderNotice:
        'తప్పిన రిమైండర్ మందు వేసుకోలేదనడానికి రుజువు కాదు. రోగిని ప్రేమతో అడగండి.',
    },
  },
  ta: {
    brand: {
      name: 'ஜியா ஒன்',
      tagline: 'பராமரிப்பு, இணைக்கப்பட்டது.',
      poweredBy: 'ஜெனெமேக்ஸ் வழங்குவது',
    },
    home: {
      today: 'இன்று',
      medicines: 'மருந்துகள்',
      appointments: 'சந்திப்புகள்',
      reports: 'ஹெல்த் வால்ட்',
      askSkydive: 'ஜீவாவிடம் கேளுங்கள்',
      needHelp: 'உதவி தேவை',
      greeting: 'உங்கள் பராமரிப்பு, ஒரே இடத்தில்.',
      offlineNotice: 'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். சேமித்த நினைவூட்டல்கள் இங்கே உள்ளன.',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'உங்களுக்கு திட்டமிட்ட நினைவூட்டல் உள்ளது. விவரங்களைப் பார்க்க Jiya One திறக்கவும்.',
      taken: 'எடுத்தேன்',
      skipped: 'தவிர்த்தேன்',
      later: 'பின்னர்',
      missed: 'தவறியது',
      empty: 'தற்போது நினைவூட்டல்கள் இல்லை.',
      forceStopNotice: 'குறிப்பு: Android அமைப்புகளில் Jiya One ஃபோர்ஸ்-ஸ்டாப் செய்தால் அலாரங்கள் நிற்கலாம்.',
    },
    medicines: {
      title: 'மருந்துகள்',
      add: 'மருந்து திட்டம் சேர்க்கவும்',
      empty: 'மருந்து திட்டங்கள் இன்னும் சேர்க்கப்படவில்லை.',
      providerIssued: 'மருத்துவர் வழங்கியது',
      patientEntered: 'நோயாளி சேர்த்தது',
    },
    appointments: {
      title: 'சந்திப்புகள்',
      add: 'சந்திப்பு சேர்க்கவும்',
      empty: 'வரவிருக்கும் சந்திப்புகள் இல்லை.',
      cancel: 'ரத்து செய்',
    },
    vault: {
      title: 'ஹெல்த் வால்ட்',
      empty: 'சுகாதார ஆவணங்கள் இன்னும் இல்லை.',
      privateNotice: 'அனைத்து பதிவுகளும் தனிப்பட்டவை; உங்கள் அனுமதியுடன் மட்டுமே பகிரப்படும்.',
    },
    skydive: {
      title: 'ஜீவாவிடம் கேளுங்கள்',
      placeholder: 'உங்கள் பதிவுகள், சந்திப்புகள் அல்லது செயலி உதவி பற்றி கேளுங்கள்…',
      send: 'கேள்',
      disclaimer:
        'ஜீவா பதிவுகளை விளக்குகிறது. இது நோய் கண்டறிதல் அல்லது மருந்து மாற்றம் செய்யாது.',
    },
    safety: {
      emergencyNotice:
        'ஜியா ஒன் அவசர சேவை அல்ல. அவசர நிலையில் உடனே 108 அல்லது 112ஐ அழைக்கவும்.',
      needHelpTitle: 'உதவி தேவை',
    },
    guardian: {
      title: 'குடும்ப பராமரிப்பு',
      connectedPatients: 'இணைக்கப்பட்ட நோயாளிகள்',
      invitations: 'அழைப்புகள்',
      carePlan: 'பகிர்ந்த பராமரிப்பு திட்டம்',
      checkins: 'தினசரி செக்-இன்',
      permissions: 'பகிர்வு அனுமதிகள்',
      settings: 'அமைப்புகள்',
      notShared: 'நோயாளி பகிரவில்லை',
      noPatients: 'இன்னும் இணைக்கப்பட்ட நோயாளிகள் இல்லை.',
      noteLabel: 'பராமரிப்பாளர் குறிப்பு (மருத்துவ அறிவுறுத்தல் அல்ல)',
      missedReminderNotice:
        'தவறிய நினைவூட்டல் மருந்து எடுக்கவில்லை என்பதற்கான ஆதாரம் அல்ல.',
    },
  },
  hi: {
    brand: {
      name: 'जिया वन',
      tagline: 'देखभाल, जुड़ी हुई।',
      poweredBy: 'जेनेमैक्स द्वारा संचालित',
    },
    home: {
      today: 'आज',
      medicines: 'दवाइयाँ',
      appointments: 'अपॉइंटमेंट',
      reports: 'हेल्थ वॉल्ट',
      askSkydive: 'जीवा से पूछें',
      needHelp: 'मदद चाहिए',
      greeting: 'आपकी देखभाल, एक ही जगह।',
      offlineNotice: 'आप ऑफ़लाइन हैं। सहेजे गए रिमाइंडर इस डिवाइस पर उपलब्ध हैं।',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'आपका एक निर्धारित रिमाइंडर है। विवरण देखने के लिए Jiya One खोलें।',
      taken: 'ले ली',
      skipped: 'छोड़ दी',
      later: 'बाद में',
      missed: 'छूट गई',
      empty: 'अभी कोई रिमाइंडर नहीं है।',
      forceStopNotice: 'नोट: Android सेटिंग्स में Jiya One फ़ोर्स-स्टॉप करने से अलार्म रुक सकते हैं।',
    },
    medicines: {
      title: 'दवाइयाँ',
      add: 'दवा योजना जोड़ें',
      empty: 'अभी कोई दवा योजना नहीं जोड़ी गई है।',
      providerIssued: 'डॉक्टर द्वारा दी गई',
      patientEntered: 'रोगी द्वारा जोड़ी गई',
    },
    appointments: {
      title: 'अपॉइंटमेंट',
      add: 'अपॉइंटमेंट जोड़ें',
      empty: 'कोई आगामी अपॉइंटमेंट नहीं है।',
      cancel: 'रद्द करें',
    },
    vault: {
      title: 'हेल्थ वॉल्ट',
      empty: 'अभी कोई स्वास्थ्य दस्तावेज़ नहीं है।',
      privateNotice: 'सभी रिकॉर्ड निजी हैं और केवल आपकी सहमति से साझा किए जाते हैं।',
    },
    skydive: {
      title: 'जीवा से पूछें',
      placeholder: 'अपने रिकॉर्ड, अपॉइंटमेंट या ऐप सहायता के बारे में पूछें…',
      send: 'पूछें',
      disclaimer:
        'जीवा रिकॉर्ड समझाती है। यह निदान, दवा लिखने या खुराक बदलने का काम नहीं करती।',
    },
    safety: {
      emergencyNotice:
        'जिया वन आपातकालीन सेवा नहीं है। आपात स्थिति में तुरंत 108 या 112 पर कॉल करें।',
      needHelpTitle: 'मदद चाहिए',
    },
    guardian: {
      title: 'पारिवारिक देखभाल',
      connectedPatients: 'जुड़े हुए मरीज़',
      invitations: 'निमंत्रण',
      carePlan: 'साझा देखभाल योजना',
      checkins: 'दैनिक चेक-इन',
      permissions: 'साझाकरण अनुमतियाँ',
      settings: 'सेटिंग्स',
      notShared: 'मरीज़ द्वारा साझा नहीं किया गया',
      noPatients: 'अभी कोई जुड़ा हुआ मरीज़ नहीं है।',
      noteLabel: 'अभिभावक का नोट (डॉक्टर का निर्देश नहीं)',
      missedReminderNotice:
        'छूटा हुआ रिमाइंडर इस बात का प्रमाण नहीं है कि दवा नहीं ली गई। कृपया प्यार से पूछें।',
    },
  },
  ml: {
    brand: {
      name: 'ജിയ വൺ',
      tagline: 'പരിചരണം, ബന്ധിപ്പിച്ചത്.',
      poweredBy: 'ജെനെമാക്സ് പവർഡ്',
    },
    home: {
      today: 'ഇന്ന്',
      medicines: 'മരുന്നുകൾ',
      appointments: 'അപ്പോയിന്റ്മെന്റുകൾ',
      reports: 'ഹെൽത്ത് വോൾട്ട്',
      askSkydive: 'ജീവയോട് ചോദിക്കുക',
      needHelp: 'സഹായം വേണം',
      greeting: 'നിങ്ങളുടെ പരിചരണം, ഒരിടത്ത്.',
      offlineNotice: 'നിങ്ങൾ ഓഫ്‌ലൈനിലാണ്. സേവ് ചെയ്ത റിമൈൻഡറുകൾ ഈ ഉപകരണത്തിൽ ലഭ്യമാണ്.',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'നിങ്ങൾക്ക് ഒരു റിമൈൻഡർ ഉണ്ട്. വിശദാംശങ്ങൾക്കായി Jiya One തുറക്കുക.',
      taken: 'കഴിച്ചു',
      skipped: 'ഒഴിവാക്കി',
      later: 'പിന്നീട്',
      missed: 'നഷ്ടപ്പെട്ടു',
      empty: 'ഇപ്പോൾ റിമൈൻഡറുകൾ ഇല്ല.',
      forceStopNotice: 'കുറിപ്പ്: Android സെറ്റിംഗ്‌സിൽ Jiya One ഫോഴ്സ്-സ്റ്റോപ്പ് ചെയ്താൽ അലാം നിലയ്ക്കാം.',
    },
    medicines: {
      title: 'മരുന്നുകൾ',
      add: 'മരുന്ന് പ്ലാൻ ചേർക്കുക',
      empty: 'മരുന്ന് പ്ലാനുകൾ ഇതുവരെ ചേർത്തിട്ടില്ല.',
      providerIssued: 'ഡോക്ടർ നൽകിയത്',
      patientEntered: 'രോഗി ചേർത്തത്',
    },
    appointments: {
      title: 'അപ്പോയിന്റ്മെന്റുകൾ',
      add: 'അപ്പോയിന്റ്മെന്റ് ചേർക്കുക',
      empty: 'വരാനിരിക്കുന്ന അപ്പോയിന്റ്മെന്റുകൾ ഇല്ല.',
      cancel: 'റദ്ദാക്കുക',
    },
    vault: {
      title: 'ഹെൽത്ത് വോൾട്ട്',
      empty: 'ആരോഗ്യ രേഖകൾ ഇതുവരെ ഇല്ല.',
      privateNotice: 'എല്ലാ രേഖകളും സ്വകാര്യമാണ്, നിങ്ങളുടെ സമ്മതത്തോടെ മാത്രമേ പങ്കിടൂ.',
    },
    skydive: {
      title: 'ജീവയോട് ചോദിക്കുക',
      placeholder: 'രേഖകൾ, അപ്പോയിന്റ്മെന്റുകൾ അല്ലെങ്കിൽ ആപ്പ് സഹായം ചോദിക്കുക…',
      send: 'ചോദിക്കുക',
      disclaimer:
        'ജീവ രേഖകൾ വിശദീകരിക്കുന്നു. ഇത് രോഗനിർണയമോ മരുന്ന് മാറ്റമോ നടത്തില്ല.',
    },
    safety: {
      emergencyNotice:
        'ജിയ വൺ അടിയന്തിര സേവനമല്ല. അടിയന്തിര സാഹചര്യത്തിൽ ഉടൻ 108 അല്ലെങ്കിൽ 112 വിളിക്കുക.',
      needHelpTitle: 'സഹായം വേണം',
    },
    guardian: {
      title: 'കുടുംബ പരിചരണം',
      connectedPatients: 'ബന്ധിപ്പിച്ച രോഗികൾ',
      invitations: 'ക്ഷണങ്ങൾ',
      carePlan: 'പങ്കിട്ട പരിചരണ പദ്ധതി',
      checkins: 'ദൈനംദിന ചെക്ക്-ഇൻ',
      permissions: 'പങ്കിടൽ അനുമതികൾ',
      settings: 'സെറ്റിംഗ്‌സ്',
      notShared: 'രോഗി പങ്കിട്ടിട്ടില്ല',
      noPatients: 'ബന്ധിപ്പിച്ച രോഗികൾ ഇതുവരെ ഇല്ല.',
      noteLabel: 'രക്ഷിതാവിന്റെ കുറിപ്പ് (ഡോക്ടറുടെ നിർദ്ദേശമല്ല)',
      missedReminderNotice:
        'നഷ്ടപ്പെട്ട റിമൈൻഡർ മരുന്ന് കഴിച്ചില്ല എന്നതിന്റെ തെളിവല്ല.',
    },
  },
} as const;

export const SUPPORTED_LANGUAGES: ReadonlyArray<{
  code: SupportedLocale;
  nativeLabel: string;
  englishLabel: string;
}> = [
  { code: 'en', nativeLabel: 'EN', englishLabel: 'English' },
  { code: 'kn', nativeLabel: 'ಕನ್ನಡ', englishLabel: 'Kannada' },
  { code: 'te', nativeLabel: 'తెలుగు', englishLabel: 'Telugu' },
  { code: 'ta', nativeLabel: 'தமிழ்', englishLabel: 'Tamil' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishLabel: 'Hindi' },
  { code: 'ml', nativeLabel: 'മലയാളം', englishLabel: 'Malayalam' },
];

export function getNextLocale(current: SupportedLocale): SupportedLocale {
  const idx = SUPPORTED_LANGUAGES.findIndex((l) => l.code === current);
  const next = SUPPORTED_LANGUAGES[(idx + 1) % SUPPORTED_LANGUAGES.length];
  return next ? next.code : 'en';
}

export function getLanguageNativeLabel(code: SupportedLocale): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.nativeLabel ?? 'EN';
}

export type MessageCatalog = (typeof messages)['en'];

export function getMessages(locale: SupportedLocale = 'en') {
  return messages[locale] ?? messages.en;
}

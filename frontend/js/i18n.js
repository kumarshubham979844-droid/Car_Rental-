/**
 * Bilingual Dictionary (English + Hindi) for Smart Car Rental Booking System
 */
(function () {
  const TRANSLATIONS = {
    en: {
      // Brand & Nav
      nav_fleet: 'Explore Fleet',
      nav_features: 'Why Us',
      nav_bookings: 'My Bookings',
      nav_admin: 'Admin',
      nav_login: 'Login',
      nav_register: 'Sign Up',
      nav_logout: 'Logout',

      // Hero
      hero_eyebrow: 'Smart Date-Wise Availability · Razorpay Secured',
      hero_title_1: 'Drive Your',
      hero_title_accent: 'Perfect Car',
      hero_title_2: 'Without the Hassle',
      hero_sub: 'Search verified vehicles by date, fuel type, and seating capacity. Enjoy automatic GST fare calculation and instant booking confirmation via Razorpay.',
      trust_1: 'No Double Bookings',
      trust_2: 'Instant Fare Calculation',
      trust_3: 'Verified Online Payment',
      hero_float_1_title: 'Instant Confirmation',
      hero_float_1_sub: 'HMAC-SHA256 verified',
      hero_float_2_title: '24/7 Smart Fleet',
      hero_float_2_sub: 'Hatchbacks to Luxury SUVs',

      // Search Bar
      lbl_location: 'Pickup City',
      ph_location: 'Any city (e.g. Delhi, Mumbai)',
      lbl_pickup: 'Pickup Date',
      lbl_return: 'Return Date',
      lbl_fuel: 'Fuel Type',
      btn_check_avail: 'Check Availability',

      // Fleet Section
      fleet_kicker: 'Curated Fleet',
      fleet_title: 'Available Cars Ready for Your Trip',
      fleet_desc: 'Real-time availability synced directly with our MySQL booking engine.',
      chip_all: 'All Cars',
      lbl_seats: 'Min Seats',
      lbl_transmission: 'Transmission',
      lbl_max_price: 'Max ₹/day',
      lbl_sort: 'Sort By',
      lbl_search: 'Search Car',
      ph_search: 'Creta, Honda, SUV...',
      btn_reset: 'Reset',
      any_option: 'Any',
      sort_featured: 'Recommended',
      sort_price_asc: 'Price: Low to High',
      sort_price_desc: 'Price: High to Low',
      sort_rating: 'Top Rated',
      sort_seats_desc: 'Most Seats',
      per_day: '/ day',
      btn_view_book: 'View & Book',
      available_badge: 'Available for dates',
      seats_label: 'Seats',
      no_cars_title: 'No matching cars found',
      no_cars_desc: 'Try clearing some filters or selecting different pickup and return dates.',

      // Highlights
      why_kicker: 'Project Highlights',
      why_title: 'Built for Real-World Reliability',
      feat_1_title: 'Smart Availability System',
      feat_1_desc: 'Atomic MySQL row-locking ensures two customers can never book the same car on overlapping dates.',
      feat_2_title: 'Verified Razorpay Payments',
      feat_2_desc: 'Orders are generated on the backend and bookings confirm only after cryptographic HMAC-SHA256 signature verification.',
      feat_3_title: 'Complete Admin Dashboard',
      feat_3_desc: 'Manage fleet inventory, archive vehicles, track bookings, inspect customers, and monitor monthly revenue in one place.',

      // Reviews
      rev_kicker: 'Customer Voices',
      rev_title: 'Loved by Everyday Travelers',

      // Car Details
      back_fleet: 'Back to Fleet',
      lbl_specs: 'Vehicle Specifications',
      lbl_features: 'Included Features',
      lbl_reserved: 'Already Reserved Dates',
      no_reserved: 'Wide open! No upcoming bookings on this car.',
      lbl_reviews: 'Customer Reviews',
      no_reviews: 'No reviews yet for this vehicle.',
      book_title: 'Reserve This Car',
      lbl_pickup_loc: 'Pickup Location',
      lbl_dropoff_loc: 'Drop-off Location',
      lbl_notes: 'Trip Notes (Optional)',
      fare_subtotal: 'Base Rental',
      fare_tax: 'GST',
      fare_total: 'Total Payable',
      btn_book_pay: 'Proceed to Secure Payment',
      login_to_book: 'Please login to complete your booking.',

      // Bookings Page
      my_bookings_kicker: 'Trip History',
      my_bookings_title: 'My Bookings & Receipts',
      my_bookings_desc: 'Track booking confirmations, retry pending payments, print receipts, or rate completed trips.',
      btn_pay_now: 'Pay Now',
      btn_receipt: 'Receipt',
      btn_cancel: 'Cancel',
      btn_review: 'Write Review',

      // Auth Modal
      login_title: 'Welcome Back',
      register_title: 'Create Customer Account',
      lbl_name: 'Full Name',
      lbl_email: 'Email Address',
      lbl_phone: 'Phone Number',
      lbl_license: 'Driving License (Optional)',
      lbl_password: 'Password',
      btn_signin: 'Login to Account',
      btn_signup: 'Create Account',

      // Admin Navigation
      adm_overview: 'Overview',
      adm_cars: 'Manage Cars',
      adm_bookings: 'Bookings',
      adm_customers: 'Customers',
      adm_payments: 'Payments',
      adm_reviews: 'Reviews',
      adm_back_site: 'Customer Site',
      adm_add_car: 'Add New Car',
      adm_kpi_cars: 'Active Cars',
      adm_kpi_bookings: 'Total Bookings',
      adm_kpi_revenue: 'Total Revenue',
      adm_kpi_customers: 'Customers',
      adm_rev_chart: 'Monthly Revenue (Last 6 Months)',
      adm_top_cars: 'Top Performing Cars',
      adm_fleet_dist: 'Fleet by Fuel Type',

      // Footer
      footer_about: 'A full-stack digital car rental platform powered by Node.js, Express.js, MySQL, and Razorpay.'
    },
    hi: {
      nav_fleet: 'कारें देखें',
      nav_features: 'खासियतें',
      nav_bookings: 'मेरी बुकिंग',
      nav_admin: 'एडमिन',
      nav_login: 'लॉगिन',
      nav_register: 'साइन अप',
      nav_logout: 'लॉगआउट',

      hero_eyebrow: 'स्मार्ट तारीख-वार उपलब्धता · रेज़रपे सुरक्षित',
      hero_title_1: 'अपनी',
      hero_title_accent: 'पसंदीदा कार',
      hero_title_2: 'मिनटों में बुक करें',
      hero_sub: 'तारीख, ईंधन प्रकार और सीटिंग क्षमता के अनुसार उपलब्ध कारें खोजें। ऑटोमैटिक किराया गणना और रेज़रपे से सुरक्षित ऑनलाइन भुगतान करें।',
      trust_1: 'कोई डबल बुकिंग नहीं',
      trust_2: 'ऑटो किराया गणना',
      trust_3: 'सत्यापित ऑनलाइन पेमेंट',
      hero_float_1_title: 'तुरंत पुष्टि',
      hero_float_1_sub: 'HMAC-SHA256 सत्यापित',
      hero_float_2_title: '24/7 स्मार्ट फ़्लीट',
      hero_float_2_sub: 'हैचबैक से लक्ज़री एसयूवी तक',

      lbl_location: 'पिकअप शहर',
      ph_location: 'कोई भी शहर (जैसे दिल्ली, मुंबई)',
      lbl_pickup: 'पिकअप तारीख',
      lbl_return: 'वापसी तारीख',
      lbl_fuel: 'ईंधन प्रकार',
      btn_check_avail: 'उपलब्धता जांचें',

      fleet_kicker: 'हमारा फ़्लीट',
      fleet_title: 'आपकी यात्रा के लिए उपलब्ध कारें',
      fleet_desc: 'MySQL बुकिंग सिस्टम से सीधी रीयल-टाइम उपलब्धता।',
      chip_all: 'सभी कारें',
      lbl_seats: 'न्यूनतम सीटें',
      lbl_transmission: 'गियरबॉक्स',
      lbl_max_price: 'अधिकतम ₹/दिन',
      lbl_sort: 'क्रमबद्ध करें',
      lbl_search: 'कार खोजें',
      ph_search: 'क्रेटा, होंडा, एसयूवी...',
      btn_reset: 'रीसेट',
      any_option: 'कोई भी',
      sort_featured: 'सुझाई गई',
      sort_price_asc: 'किराया: कम से ज़्यादा',
      sort_price_desc: 'किराया: ज़्यादा से कम',
      sort_rating: 'सर्वश्रेष्ठ रेटिंग',
      sort_seats_desc: 'अधिकतम सीटें',
      per_day: '/ दिन',
      btn_view_book: 'देखें और बुक करें',
      available_badge: 'इन तारीखों पर उपलब्ध',
      seats_label: 'सीटें',
      no_cars_title: 'कोई कार नहीं मिली',
      no_cars_desc: 'कृपया फ़िल्टर बदलें या दूसरी पिकअप और वापसी तारीख चुनें।',

      why_kicker: 'प्रोजेक्ट की मुख्य विशेषताएं',
      why_title: 'भरोसेमंद और सुरक्षित सिस्टम',
      feat_1_title: 'स्मार्ट उपलब्धता सिस्टम',
      feat_1_desc: 'MySQL ट्रांज़ैक्शन लॉक यह सुनिश्चित करता है कि दो ग्राहक एक ही समय में एक ही कार बुक न कर सकें।',
      feat_2_title: 'सत्यापित रेज़रपे भुगतान',
      feat_2_desc: 'पेमेंट ऑर्डर बैकएंड से बनता है और बुकिंग केवल HMAC-SHA256 सिग्नेचर वेरिफ़िकेशन के बाद ही कन्फ़र्म होती है।',
      feat_3_title: 'सम्पूर्ण एडमिन डैशबोर्ड',
      feat_3_desc: 'एक ही डैशबोर्ड से कारें जोड़ें/आर्काइव करें, बुकिंग मैनेज करें, ग्राहक देखें और मासिक कमाई ट्रैक करें।',

      rev_kicker: 'ग्राहकों की राय',
      rev_title: 'हमारे खुश ग्राहकों के अनुभव',

      back_fleet: 'वापस सभी कारों पर',
      lbl_specs: 'गाड़ी के विवरण',
      lbl_features: 'उपलब्ध सुविधाएं',
      lbl_reserved: 'पहले से बुक तारीखें',
      no_reserved: 'यह कार आने वाली तारीखों में पूरी तरह उपलब्ध है।',
      lbl_reviews: 'ग्राहक समीक्षाएं',
      no_reviews: 'इस कार के लिए अभी कोई समीक्षा नहीं है।',
      book_title: 'यह कार बुक करें',
      lbl_pickup_loc: 'पिकअप स्थान',
      lbl_dropoff_loc: 'ड्रॉप स्थान',
      lbl_notes: 'यात्रा नोट्स (वैकल्पिक)',
      fare_subtotal: 'मूल किराया',
      fare_tax: 'जीएसटी (GST)',
      fare_total: 'कुल देय राशि',
      btn_book_pay: 'सुरक्षित भुगतान के लिए आगे बढ़ें',
      login_to_book: 'बुकिंग पूरी करने के लिए कृपया लॉगिन करें।',

      my_bookings_kicker: 'यात्रा इतिहास',
      my_bookings_title: 'मेरी बुकिंग और रसीदें',
      my_bookings_desc: 'अपनी बुकिंग स्थिति देखें, पेंडिंग पेमेंट पूरा करें, रसीद प्रिंट करें या समीक्षा दें।',
      btn_pay_now: 'भुगतान करें',
      btn_receipt: 'रसीद',
      btn_cancel: 'रद्द करें',
      btn_review: 'रिव्यू लिखें',

      login_title: 'फिर से स्वागत है',
      register_title: 'नया ग्राहक खाता बनाएं',
      lbl_name: 'पूरा नाम',
      lbl_email: 'ईमेल पता',
      lbl_phone: 'मोबाइल नंबर',
      lbl_license: 'ड्राइविंग लाइसेंस (वैकल्पिक)',
      lbl_password: 'पासवर्ड',
      btn_signin: 'लॉगिन करें',
      btn_signup: 'खाता बनाएं',

      adm_overview: 'ओवरव्यू',
      adm_cars: 'कार प्रबंधन',
      adm_bookings: 'बुकिंग',
      adm_customers: 'ग्राहक',
      adm_payments: 'भुगतान',
      adm_reviews: 'समीक्षाएं',
      adm_back_site: 'ग्राहक वेबसाइट',
      adm_add_car: 'नई कार जोड़ें',
      adm_kpi_cars: 'सक्रिय कारें',
      adm_kpi_bookings: 'कुल बुकिंग',
      adm_kpi_revenue: 'कुल कमाई',
      adm_kpi_customers: 'ग्राहक',
      adm_rev_chart: 'मासिक कमाई (पिछले 6 महीने)',
      adm_top_cars: 'शीर्ष कारें',
      adm_fleet_dist: 'ईंधन के अनुसार कारें',

      footer_about: 'Node.js, Express.js, MySQL और Razorpay पर आधारित आधुनिक ऑनलाइन कार रेंटल प्लेटफॉर्म।'
    }
  };

  const LANG_KEY = 'scr_lang';

  function getLang() {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'hi' ? 'hi' : 'en';
  }

  function t(key, fallback) {
    const lang = getLang();
    return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.en[key] || fallback || key;
  }

  function applyTranslations() {
    const lang = getLang();
    document.documentElement.lang = lang;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = t(key);
      if (val) el.textContent = val;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      const val = t(key);
      if (val) el.setAttribute('placeholder', val);
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
  }

  async function setLang(lang) {
    const normalized = lang === 'hi' ? 'hi' : 'en';
    localStorage.setItem(LANG_KEY, normalized);
    applyTranslations();
    window.dispatchEvent(new CustomEvent('scr:langchange', { detail: { lang: normalized } }));

    // Persist preference in DB if authenticated
    if (localStorage.getItem('scr_token')) {
      try {
        await fetch('/api/auth/language', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('scr_token')}`
          },
          body: JSON.stringify({ lang: normalized })
        });
      } catch {
        // Non-blocking
      }
    }
  }

  function bindLangToggle() {
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });
    applyTranslations();
  }

  window.SCR_I18N = { getLang, setLang, t, applyTranslations, bindLangToggle };
})();

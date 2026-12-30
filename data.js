/* بيانات التطبيق: التطعيمات المصرية، علامات الأمان ومصادرها، مقياس إدنبرة، تقديرات النوم */
window.DATA = (function () {

  const SOURCES = {
    who: { name: 'منظمة الصحة العالمية — معايير نمو الطفل', url: 'https://www.who.int/tools/child-growth-standards/standards' },
    nhsWet: { name: 'NHS — هل الطفل بياخد لبن كفاية؟', url: 'https://www.nhs.uk/baby/breastfeeding-and-bottle-feeding/breastfeeding-problems/enough-milk/' },
    aapFeed: { name: 'American Academy of Pediatrics — كمية وعدد الرضعات', url: 'https://www.healthychildren.org/english/ages-stages/baby/feeding-nutrition/pages/how-often-and-how-much-should-your-baby-eat.aspx' },
    aapFever: { name: 'American Academy of Pediatrics — الحرارة عند الرضيع', url: 'https://www.healthychildren.org/english/health-issues/conditions/fever/Pages/Fever-and-Your-Baby.aspx' },
    stanford: { name: 'Stanford Newborn Nursery — نزول الوزن ١٠٪', url: 'https://med.stanford.edu/newborns/professional-education/breastfeeding/babies-at-risk/infant-with-loss-of-10--birth-weight.html' },
    epdsReal: { name: 'مقياس إدنبرة لاكتئاب ما بعد الولادة (١٩٨٧)', url: 'https://www.fresno.ucsf.edu/pediatrics/downloads/edinburghscale.pdf' },
    unicefVac: { name: 'يونيسف مصر — الجدول الزمني لتطعيمات الطفولة (وزارة الصحة والسكان)', url: 'https://www.unicef.org/egypt/media/11676/file/Immunization_Schedule.pdf' },
    aasm: { name: 'الأكاديمية الأمريكية لطب النوم — ساعات نوم الأطفال الموصى بها', url: 'https://aasm.org/resources/pdf/sleep-duration-recommendations.pdf' }
  };

  // جدول التطعيمات القومي المصري — من الجدول المنشور عند يونيسف مصر عن وزارة الصحة والسكان
  const VACCINES = [
    { id: 'hepb0', name: 'التهاب كبدي ب — الجرعة الصفرية', ageDays: 0, note: 'في أول ٢٤ ساعة من الولادة' },
    { id: 'bcg', name: 'الدرن (BCG)', ageDays: 30, note: 'مع الجرعة الصفرية لشلل الأطفال، في الشهر الأول' },
    { id: 'opv0', name: 'شلل الأطفال — الجرعة الصفرية', ageDays: 30, note: 'نقطتان بالفم' },
    { id: 'm2', name: 'شلل الأطفال + الخماسي — الجرعة الأولى', ageDays: 60, note: 'شلل بالفم وحقن، والخماسي في الفخذ' },
    { id: 'm4', name: 'شلل الأطفال + الخماسي — الجرعة الثانية', ageDays: 120, note: '' },
    { id: 'm6', name: 'شلل الأطفال + الخماسي — الجرعة الثالثة + فيتامين أ', ageDays: 180, note: '١٠٠ ألف وحدة فيتامين أ' },
    { id: 'm9', name: 'شلل الأطفال — الجرعة الرابعة', ageDays: 270, note: '' },
    { id: 'm12', name: 'شلل الأطفال (جرعة السنة) + الحصبة والنكاف والحصبة الألمانية', ageDays: 365, note: 'مع ٢٠٠ ألف وحدة فيتامين أ' },
    { id: 'm18', name: 'شلل الأطفال المنشطة + الثلاثي + الحصبة والنكاف', ageDays: 545, note: 'مع ٢٠٠ ألف وحدة فيتامين أ' }
  ];

  // نافذة اليقظة التقديرية حسب العمر (بالدقائق) — تقدير مبدئي بيتظبط من سجل الطفل
  const WAKE = [
    { maxMonths: 1, min: 45, max: 60 },
    { maxMonths: 2, min: 60, max: 90 },
    { maxMonths: 3, min: 75, max: 120 },
    { maxMonths: 4, min: 90, max: 150 },
    { maxMonths: 6, min: 120, max: 180 },
    { maxMonths: 9, min: 150, max: 210 },
    { maxMonths: 12, min: 180, max: 240 },
    { maxMonths: 18, min: 240, max: 300 },
    { maxMonths: 24, min: 300, max: 360 },
    { maxMonths: 48, min: 360, max: 420 }
  ];

  // مقياس إدنبرة — ١٠ بنود، كل بند ٠ إلى ٣ (ترجمة عملية للاستخدام في التطبيق)
  const EPDS = [
    { q: 'قدرت أضحك وأشوف الجانب الطريف في الأمور', a: ['زي ما كنت دايمًا', 'أقل شوية من الأول', 'أقل بكتير دلوقتي', 'مش قادرة خالص'] },
    { q: 'كنت متطلعة للمستقبل وبستمتع بحاجات جاية', a: ['زي ما كنت دايمًا', 'أقل شوية من الأول', 'أقل بكتير دلوقتي', 'مش قادرة خالص'] },
    { q: 'لومت نفسي من غير داعي لما حاجة غلط تحصل', a: ['لأ، عمري ما عملت كده', 'نادرًا', 'أحيانًا', 'أغلب الوقت'] },
    { q: 'كنت قلقانة أو متوترة من غير سبب واضح', a: ['لأ خالص', 'نادرًا', 'أحيانًا', 'كثير أوي'] },
    { q: 'حسيت بخوف أو رعب من غير سبب واضح', a: ['لأ خالص', 'نادرًا', 'أحيانًا', 'كثير أوي'] },
    { q: 'الحاجات بقت فوق طاقتي', a: ['لأ، كنت متحكمة', 'أغلب الوقت كنت متحكمة', 'أحيانًا مش قادرة', 'أغلب الوقت مش قادرة'] },
    { q: 'كنت تعبانة لدرجة إن النوم صعب عليّا', a: ['لأ خالص', 'نادرًا', 'أحيانًا', 'أغلب الوقت'] },
    { q: 'حسيت بإحباط أو حزن', a: ['لأ خالص', 'نادرًا', 'أحيانًا', 'أغلب الوقت'] },
    { q: 'كنت تعبانة لدرجة إني بعيّط', a: ['لأ، عمري ما عملت كده', 'نادرًا', 'أحيانًا', 'أغلب الوقت'] },
    { q: 'خطر في بالي إني أأذي نفسي', a: ['لأ، عمري ما فكرت', 'نادرًا', 'أحيانًا', 'أحيانًا كتير'] }
  ];

  const MOOD_TAGS = ['مرتاحة', 'تعبانة', 'قلقانة', 'مبسوطة', 'مكتئبة', 'عصبية', 'مش مركزة', 'نمت كفاية'];

  const DIAPER = [
    { v: 'wet', label: 'مبلولة' },
    { v: 'dirty', label: 'وسخة' },
    { v: 'both', label: 'الاتنين' }
  ];

  return { SOURCES, VACCINES, WAKE, EPDS, MOOD_TAGS, DIAPER };
})();

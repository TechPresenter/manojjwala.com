<?php
/**
 * Better first lines, Hindi headings with the author's name, links between his books, articles and biography, and Hindi for the questions
 * that had none. Every fact stands elsewhere on the website already. bin/texts.php changes a text only while it still reads as in "from".
 */
declare(strict_types=1);

$link = static fn(string $url, string $text) => "<a href=\"$url\">$text</a>";
$beti = $link('/books/mahatma-ki-beti-aur-siyasat', 'महात्मा की बेटी और सियासत'); $safed = $link('/books/safed-aatank-hume-se-maino-tak', 'सफेद-आतंक: ह्यूम से माईनो तक');
$secularitis = $link('/books/secularitis-gujarat-se-dilli-tak', 'सेक्युलर्टाइटिस: गुजरात से दिल्ली तक'); $devasur = $link('/books/devasur-sangram-ka-aadhunik-saranjam', 'देवासुर संग्राम का आधुनिक सरंजाम');
$jung = $link('/books/jung-zindagi-ki', 'जंग जिंदगी की'); $bharat = $link('/books/bharat-punarutthan-ek-daiviya-abhiyan', 'भारत पुनरुत्थान: एक दैवीय अभियान');

$heading = static fn(string $page, string $title, string $hindi, string $new, ?string $small = null) => [
    ['page' => $page, 'block' => 'pageHeader', 'field' => 'title', 'from' => $title, 'to' => $new],
    ['page' => $page, 'block' => 'pageHeader', 'field' => 'kicker', 'from' => $hindi, 'to' => $small ?? $title],
];
$hide = static fn(string $page) => ['page' => $page, 'seo' => 'noindex', 'from' => null, 'to' => true];
$both = static fn(string $q, string $question, string $answer, string $hindi) => [
    ['table' => 'faqs', 'where' => ['question' => $q], 'field' => 'answer', 'from' => $answer, 'to' => "$answer\n\n$hindi"],
    ['table' => 'faqs', 'where' => ['question' => $q], 'field' => 'question', 'from' => $q, 'to' => "$q $question"],
];
$first = 'मेरा यह अभियान सर्वथा व्यक्तिक है और इस कारण मैं अपना सर्वस्व गंवा चुका हूं।';
$second = 'इस निमित्त विभिन्न पुस्तकों व सैकडों लेखों एवं सम-सामयिक टिप्पणियों-प्रतिक्रियाओं और भाषणों-व्याख्यानों के रुप में अनेकानेक दुर्लभ जानकारियां मिलेंगी आपको मेरे इस अंतर्जाल ठिकाने पर।';

return [
    // Who he is, in the first lines. His own words follow, marked as his.
    ['page' => 'home', 'block' => 'imageText', 'field' => 'html', 'from' => "<p>$first</p><p>$second</p>", 'to' => "<p>मनोज ज्वाला (मूल नाम एम. के. पाण्डेय) झारखण्ड के पलामू जिले के हिन्दी पत्रकार और लेखक हैं। वे वर्ष 1987 से पत्रकारिता-लेखन में सक्रिय हैं। उनकी पांच पुस्तकें प्रकाशित हैं, जिनमें व्यंग्य-उपन्यास {$beti} और {$secularitis} शामिल हैं।</p><p>उनके अपने शब्दों में: “{$first}</p><p>{$second}”</p>"],
    ['page' => 'home', 'block' => 'imageText', 'field' => 'title', 'from' => 'A journalist who questions the accepted story', 'to' => 'मनोज ज्वाला कौन हैं?'],
    ['page' => 'home', 'block' => 'imageText', 'field' => 'kicker', 'from' => 'मैं जो हूं', 'to' => 'परिचय'],
    ['page' => 'about', 'block' => 'pageHeader', 'field' => 'text', 'from' => 'पत्रकार, लेखक, साहित्यकार, विचारक, अन्वेषक', 'to' => 'झारखण्ड के पलामू जिले के हिन्दी पत्रकार, लेखक, साहित्यकार, विचारक और अन्वेषक, जो वर्ष 1987 से पत्रकारिता-लेखन में सक्रिय हैं।'],
    ['page' => 'about', 'block' => 'richText', 'field' => 'html', 'end' => '<p>पूरा जीवन परिचय पढ़ें: ' . $link('/biography', 'मनोज ज्वाला का जीवन परिचय') . '</p>'],
    ['page' => 'biography', 'block' => 'pageHeader', 'field' => 'text', 'from' => 'मूल नाम एम. के. पाण्डेय, किंतु लेखन-क्षेत्र में ‘मनोज ज्वाला’ नाम प्रचलित।', 'to' => 'मनोज ज्वाला का मूल नाम एम. के. पाण्डेय है, किंतु लेखन-क्षेत्र में ‘मनोज ज्वाला’ नाम प्रचलित है। जन्म पलामू जिले के डालटनगंज के रेड़मा गांव में हुआ। वे वर्ष 1987 से पत्रकारिता-लेखन में सक्रिय हैं: 11 वर्ष दैनिक प्रभात खबर और 3 वर्ष दैनिक हिन्दुस्तान में।'],
    ['page' => 'biography', 'block' => 'imageText', 'field' => 'html', 'from' => '<ul><li>महात्मा की बेटी और सियासत (उपन्यास)</li><li>सफेद-आतंक: ह्यूम से माईनो तक</li><li>सेक्युलर्टाइटिस: गुजरात से दिल्ली तक (व्यंग्य-उपन्यास)</li><li>देवासुर संग्राम का आधुनिक सरंजाम</li><li>जंग जिंदगी की (कविता संग्रह)</li></ul><p>विभिन्न राष्ट्रीय मुद्दों पर सैकड़ों लेख प्रकाशित। ‘भारत पुनरुत्थान: एक दैवीय अभियान’ नामक पुस्तक प्रकाशनाधीन।</p>',
        'to' => "<ul><li>{$beti} (उपन्यास)</li><li>{$safed}</li><li>{$secularitis} (व्यंग्य-उपन्यास)</li><li>{$devasur}</li><li>{$jung} (कविता संग्रह)</li></ul><p>विभिन्न राष्ट्रीय मुद्दों पर " . $link('/articles', 'सैकड़ों लेख') . " प्रकाशित। ‘{$bharat}’ नामक पुस्तक प्रकाशनाधीन।</p>"],

    // The main heading of every list says whose it is.
    ...$heading('biography', 'Biography', 'लेखक-परिचय', 'मनोज ज्वाला का जीवन परिचय'),
    ...$heading('books', 'Books', 'पुस्तकें', 'मनोज ज्वाला की पुस्तकें'),
    ...$heading('articles', 'Articles', 'लेख', 'मनोज ज्वाला के लेख'),
    ...$heading('news', 'News & media', 'समाचार', 'मनोज ज्वाला से जुड़े समाचार'),
    ...$heading('events', 'Events', 'कार्यक्रम', 'मनोज ज्वाला के कार्यक्रम और व्याख्यान'),
    ...$heading('activities', 'Activities', 'गतिविधियां', 'मनोज ज्वाला की गतिविधियां'),
    ...$heading('gallery', 'Photo gallery', 'चित्र-दीर्घा', 'मनोज ज्वाला के चित्र'),
    ...$heading('shop', 'Shop', 'पुस्तक-दुकान', 'मनोज ज्वाला की पुस्तकें मंगाएं'),
    ...$heading('contact', 'Contact', 'सम्पर्क', 'मनोज ज्वाला से सम्पर्क'),
    ...$heading('faqs', 'Questions & answers', 'प्रश्न और उत्तर', 'प्रश्न और उत्तर'),

    // Nothing stands on these pages yet. Show them to search engines again with the first entry.
    $hide('podcasts'), $hide('videos'), $hide('interviews'),

    // Books that had one line only.
    ['table' => 'books', 'where' => ['slug' => 'devasur-sangram-ka-aadhunik-saranjam'], 'field' => 'content', 'from' => null, 'to' => '<p>‘देवासुर संग्राम का आधुनिक सरंजाम’ (Devasur Sangram Ka Aadhunik Saranjam) पत्रकार और लेखक मनोज ज्वाला (एम. के. पाण्डेय) की हिन्दी पुस्तक है। लेखक के अनुसार इसका विषय है: भारत के विरुद्ध पश्चिम के बौद्धिक षड्यंत्र।</p><p>इससे मिलते विषय पर उनका लेख भी पढ़ें: ' . $link('/articles/bharat-ke-viruddh-buddhi-bahaduron-ka-bauddhik-yuddh', 'भारत के विरुद्ध भारतीय ‘बुद्धि-बहादुरों’ का बौद्धिक युद्ध') . '</p>'],
    ['table' => 'books', 'where' => ['slug' => 'safed-aatank-hume-se-maino-tak'], 'field' => 'content', 'from' => null, 'to' => '<p>‘सफेद-आतंक: ह्यूम से माईनो तक’ (Safed Aatank: Hume Se Maino Tak) एम. के. पाण्डेय की हिन्दी पुस्तक है। एम. के. पाण्डेय लेखक का मूल नाम है; लेखन-क्षेत्र में वे ‘मनोज ज्वाला’ नाम से जाने जाते हैं।</p><p>लेखक के बारे में पढ़ें: ' . $link('/biography', 'मनोज ज्वाला का जीवन परिचय') . '</p>'],
    ['table' => 'books', 'where' => ['slug' => 'jung-zindagi-ki'], 'field' => 'content', 'from' => null, 'to' => "<p>‘जंग जिंदगी की’ (Jung Zindagi Ki) पत्रकार और लेखक मनोज ज्वाला का हिन्दी कविता संग्रह है।</p><p>उनके व्यंग्य-उपन्यास भी देखें: {$beti} और {$secularitis}</p>"],
    ['table' => 'books', 'where' => ['slug' => 'bharat-punarutthan-ek-daiviya-abhiyan'], 'field' => 'content', 'from' => null, 'to' => '<p>‘भारत पुनरुत्थान: एक दैवीय अभियान’ (Bharat Punarutthan: Ek Daiviya Abhiyan) मनोज ज्वाला की प्रकाशनाधीन हिन्दी पुस्तक है। प्रकाशन की सूचना पाने के लिए इसी पृष्ठ का फॉर्म भरें।</p>'],
    ['table' => 'books', 'where' => ['slug' => 'mahatma-ki-beti-aur-siyasat'], 'seo' => 'title', 'from' => 'महात्मा की बेटी और सियासत (Mahatma Ki Beti Aur Siyasat)', 'to' => 'महात्मा की बेटी और सियासत | मनोज ज्वाला का व्यंग्य-उपन्यास'],
    ['table' => 'books', 'where' => ['slug' => 'mahatma-ki-beti-aur-siyasat'], 'seo' => 'description', 'from' => 'महात्मा गांधी के ‘हिन्द स्वराज’ की शताब्दी पर रचित और तीन संस्करणों में प्रकाशित हास्य-व्यंग्य उपन्यास। Satirical novel in Hindi by Manoj Jwala.', 'to' => 'महात्मा गांधी के ‘हिन्द स्वराज’ की शताब्दी पर रचित, तीन संस्करणों में प्रकाशित हास्य-व्यंग्य उपन्यास। Mahatma Ki Beti Aur Siyasat, a satirical Hindi novel.'],
    ['table' => 'books', 'where' => ['slug' => 'secularitis-gujarat-se-dilli-tak'], 'seo' => 'title', 'from' => 'सेक्युलर्टाइटिस: गुजरात से दिल्ली तक (Secularitis) | उपन्यास', 'to' => 'सेक्युलर्टाइटिस (Secularitis) | मनोज ज्वाला का व्यंग्य-उपन्यास'],

    // From an article to the book on a related subject, and from the event to its news.
    ['table' => 'articles', 'where' => ['slug' => 'mahatma-ke-sarathi-aur-gandhi-ki-palki'], 'field' => 'content', 'end' => "<p>लेखक की सम्बन्धित पुस्तक: {$beti}</p>"],
    ['table' => 'articles', 'where' => ['slug' => 'bharat-ke-viruddh-buddhi-bahaduron-ka-bauddhik-yuddh'], 'field' => 'content', 'end' => "<p>लेखक की सम्बन्धित पुस्तक: {$devasur}</p>"],
    ['table' => 'happenings', 'where' => ['slug' => 'dr-ambedkar-karyakram-rajasthan-kendriya-vishwavidyalaya'], 'field' => 'content', 'end' => '<p>' . $link('/news/rajasthan-kendriya-vishwavidyalaya-mukhya-atithi', 'इस कार्यक्रम का समाचार पढ़ें') . ' या ' . $link('/contact', 'मनोज ज्वाला को व्याख्यान के लिए आमंत्रित करें') . '।</p>'],
    ['table' => 'happenings', 'where' => ['slug' => 'dr-ambedkar-karyakram-rajasthan-kendriya-vishwavidyalaya'], 'seo' => 'title', 'from' => 'डॉ. आंबेडकर पर कार्यक्रम, राजस्थान केन्द्रीय विश्वविद्यालय', 'to' => 'डॉ. आंबेडकर पर कार्यक्रम में मनोज ज्वाला, 14 अप्रैल 2025'],

    // The visit to the school did not say who came.
    ['table' => 'happenings', 'where' => ['slug' => 'aavasiya-prathmik-vidyalaya-karampahar-sahebganj'], 'field' => 'excerpt', 'from' => 'साहेबगंज (झारखण्ड) के करमपहाड़ स्थित आवासीय विद्यालय में विद्यार्थियों के साथ।', 'to' => 'साहेबगंज (झारखण्ड) के करमपहाड़ स्थित आवासीय विद्यालय में विद्यार्थियों के साथ मनोज ज्वाला।'],
    ['table' => 'happenings', 'where' => ['slug' => 'aavasiya-prathmik-vidyalaya-karampahar-sahebganj'], 'field' => 'content', 'from' => '<p>झारखण्ड सरकार के कल्याण विभाग के अंतर्गत साहेबगंज जिले के करमपहाड़ स्थित आदिम जनजाति आवासीय प्राथमिक विद्यालय में विद्यार्थियों के साथ। मार्च 2026।</p>', 'to' => '<p>मार्च 2026 में मनोज ज्वाला झारखण्ड के साहेबगंज जिले के करमपहाड़ स्थित आदिम जनजाति आवासीय प्राथमिक विद्यालय में विद्यार्थियों के साथ रहे। यह विद्यालय झारखण्ड सरकार के कल्याण विभाग के अंतर्गत है।</p>'],
    ['table' => 'happenings', 'where' => ['slug' => 'aavasiya-prathmik-vidyalaya-karampahar-sahebganj'], 'seo' => 'title', 'from' => 'करमपहाड़ का आवासीय प्राथमिक विद्यालय, साहेबगंज | मार्च 2026', 'to' => 'करमपहाड़ के आवासीय विद्यालय में मनोज ज्वाला, साहेबगंज'],

    // Questions: Hindi beside the English, and only the ways to pay that the website really offers.
    ...$both('How do I order a book marked “Price on enquiry”?', 'जिस पुस्तक का मूल्य नहीं दिया है, उसे कैसे मंगाएं?', 'Open the book and choose “Enquire about this book”. Your message reaches us directly and we reply with the price and delivery details.', 'पुस्तक का पृष्ठ खोलें और “Enquire about this book” चुनें। आपका संदेश सीधे हम तक पहुंचता है और हम मूल्य तथा वितरण की जानकारी देते हैं।'),
    ...$both('How can I follow my order?', 'अपना ऑर्डर कैसे देखें?', 'Use the link in your order email, or open Track an order and enter your order number with the email address or mobile number you ordered with.', 'ऑर्डर के ईमेल में दिया लिंक खोलें, या Track an order पृष्ठ पर ऑर्डर संख्या और वही ईमेल या मोबाइल नंबर लिखें, जिससे ऑर्डर किया था।'),
    ...$both('How do I invite Manoj Jwala to speak?', 'मनोज ज्वाला को व्याख्यान के लिए कैसे आमंत्रित करें?', 'Write through the contact form and choose “Invite to speak”. Please mention the date, city, venue and subject.', 'सम्पर्क-फॉर्म में “Invite to speak” चुनें और तिथि, नगर, स्थान तथा विषय लिखें।'),
    ...$both('May I republish an article?', 'क्या लेख को पुनः प्रकाशित किया जा सकता है?', 'Please ask first through the contact form, and mention where you would like to publish it.', 'कृपया पहले सम्पर्क-फॉर्म से पूछ लें और बताएं कि लेख कहां प्रकाशित करना है।'),
    ...$both('How do I get a receipt for my contribution?', 'सहयोग-राशि की रसीद कैसे मिलेगी?', 'As soon as your contribution has been received, a PDF receipt goes to your email. You can also download it at any time from the page of your contribution. The link to that page is in the same email.', 'सहयोग-राशि प्राप्त होते ही PDF रसीद आपके ईमेल पर जाती है। उसे अपने सहयोग के पृष्ठ से कभी भी डाउनलोड कर सकते हैं; उस पृष्ठ का लिंक उसी ईमेल में होता है।'),
    ...$both('What if a book arrives damaged, or is the wrong one?', 'पुस्तक खराब या गलत मिले तो क्या करें?', 'The page Refunds & cancellation says what to do and how money is returned. Please keep a photo of the parcel and the book.', 'Refunds & cancellation पृष्ठ पर लिखा है कि क्या करना है और राशि कैसे लौटाई जाती है। कृपया पार्सल और पुस्तक का चित्र रख लें।'),
    ...$both('Can I make the text of an article larger?', 'क्या लेख के अक्षर बड़े किए जा सकते हैं?', 'Yes. The buttons above every article make the letters smaller or larger and change the page to white, yellow or dark. Your choice stays on your device.', 'हां। हर लेख के ऊपर के बटनों से अक्षर छोटे या बड़े होते हैं और पृष्ठ सफेद, पीला या गहरा होता है। आपकी पसंद आपके ही उपकरण पर रहती है।'),
    ...$both('Can I listen to an article?', 'क्या लेख सुना जा सकता है?', 'Yes, if your phone or computer has a Hindi voice. Press “लेख सुनें” above the article. The paragraph being read is marked in the text.', 'हां, यदि आपके फोन या कंप्यूटर में हिन्दी आवाज है। लेख के ऊपर “लेख सुनें” दबाएं। पढ़ा जा रहा अनुच्छेद लेख में चिह्नित दिखता है।'),
    ...$both('Where can I see an article as it was printed?', 'छपा हुआ लेख कहां देखें?', 'When we have the cutting from the newspaper, it stands beside the article. Press it to open and enlarge it.', 'जिस लेख की अखबारी कतरन हमारे पास है, वह लेख के साथ दी गई है। उसे दबाकर खोलें और बड़ा करके देखें।'),
    ...$both('How do I hear about new writing?', 'नए लेखन की सूचना कैसे मिलेगी?', 'Enter your email address in the newsletter field at the bottom of any page. Every newsletter has a link to leave the list.', 'किसी भी पृष्ठ के नीचे न्यूज़लेटर के खाने में अपना ईमेल लिखें। हर न्यूज़लेटर में सूची छोड़ने का लिंक होता है।'),
    // The contribution form has no field for a transaction reference while UPI and bank transfer are off.
    ['table' => 'faqs', 'where' => ['question' => 'I paid by UPI or bank transfer. What happens next?'], 'field' => 'status', 'from' => 'published', 'to' => 'draft'],
    ['table' => 'faqs', 'where' => ['question' => 'How can I support the campaign of Manoj Jwala? मनोज ज्वाला के अभियान को सहयोग कैसे दें?'], 'field' => 'answer', 'from' => ['You can make a contribution on the Donate page, which shows the ways to pay.', 'Donate पृष्ठ पर सहयोग-राशि दी जा सकती है; भुगतान के तरीके वहीं दिए गए हैं।'], 'to' => ['Fill in the form on the Donate page with the amount you wish to give. When no way to pay is shown there, we contact you about the payment.', 'Donate पृष्ठ के फॉर्म में सहयोग-राशि लिखें। जब वहां भुगतान का कोई तरीका न दिखे, तो भुगतान के लिए हम आपसे सम्पर्क करेंगे।']],
];

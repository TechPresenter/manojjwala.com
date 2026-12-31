<?php
declare(strict_types=1);

/*
 * Starting content. Sources: the "हमारे बारे में" PDF, the jacket of सेक्युलर्टाइटिस, the back cover of
 * महात्मा की बेटी और सियासत, the four newspaper clippings and the event photographs supplied by the client.
 * "@name" refers to an image in seed/assets. Facts that were not in those sources are left empty on purpose.
 */
$bio = <<<'HTML'
<p>मैं भारत राष्ट्र और धर्म एवं धर्मधारी समाज के विरुद्ध चल रहे रिलीजियस-मजहबी राजनीतिक-बौद्धिक षड्यंत्रों के विरुद्ध लेखन-भाषण-चिंतन-मंथन में सक्रिय एक ऐसा पत्रकार-लेखक-साहित्यकार-विचारक-अन्वेषक हूं, जो ‘सच का झूठ’ एवं ‘झूठ का सच’ उजागर करने और अंग्रेजी औपनिवेशिक स्थापनाओं को ध्वस्त करने का अभियान चला रहा हूं। जी हां, सच का झूठ और झूठ का सच; अर्थात प्रायोजित सच के वास्तविक झूठ एवं वास्तविक झूठ के प्रायोजित सच को प्रकाशित करने और शासन प्रशासन शिक्षा चिकित्सा राजनीति समाजनीति में व्याप्त पश्चिमी रिलीजियस मजहबी षड्यंत्रकारी स्थापनाओं को तार तार करने का बौद्धिक अभियान।</p>
<p>मेरा यह अभियान सर्वथा व्यक्तिक है और इस कारण मैं अपना सर्वस्व गंवा चुका हूं। मेरा मानना है कि आज के भारत एवं भारतीय समाज की सभी समस्याओं की जड यहां की मौजुदा राजनीति है, जो अभारतीय पश्चिमी रिलीजियस मजहबी षड्यंत्रों की शिकार हो कर धर्मनिरपेक्ष होते-होते धर्म-विरोधी एवं रिलीजन व मजहब के सापेक्ष हो गई है; जबकि राजनीति की तो उत्पत्ति ही धर्म से हुई है। धर्म विरोधी राजनीति अनर्थकारी है और मानवता व सम्भ्यता; दोनों के लिए खतरनाक है।</p>
<p>लेकिन अंग्रेजी शासन के जमाने से ही अपने देश में कायम रिलीजियस मजहबी अंग्रेजी शिक्षा पद्धति के कारण रिलीजन व मजहब को भी धर्म का पर्याय मान लिए अथवा मनवा लिए जाने के कारण एक प्रकार का बौद्धिक संभ्रम कायम हो जाने से बडा भारी अनर्थ हो रहा है। इस बौद्धिक संभ्रम का निर्माण करने वाले अनेक तथ्य और सत्य ऐसे हैं, जिनसे हमारे देशवासी अनभिज्ञ हैं; क्योंकि वे सारे तथ्य व सत्य एक वैश्विक रिलीजियस-मजहबी-वामपंथी षड्यंत्र के तहत छिपाये जाते रहे हैं और उनके बदले प्रायोजित कुतथ्य व सुनियोजित असत्य स्थापित कर प्रचारित किये जाते रहे हैं। इतना ही नहीं, इस वैश्विक-बौद्धिक षड्यंत्र के तहत तदनुकूल जनमानस निर्मित करने के लिए तदनुसार नित नये-नये आख्यान (नैरेटिव) भी रचे-गढे जाते रहे हैं।</p>
<p>धर्म (सनातन-हिन्दू-जैन-बौद्ध-सिक्ख) एवं धर्मधारी सनातन राष्ट्र (भारत) और धर्मधारी बहुसंख्यक भारतीय समाज के विरुद्ध चल रहे इस वैश्विक-बौद्धिक षड्यंत्र के क्रियान्वयन में राजनीति एवं राज्य-संपोषित औपनिवेशिक शिक्षा-पद्धति व शिक्षण-संस्थानों और बाजारु शक्तियों (फिल्मी कलाकारों) के साथ चर्च-संपोषित विभिन्न स्वयंसेवी संस्थाओं (एन०जी०ओ०) और मीडिया-घरानों का एक गुप्त व सशक्त गठजोड कायम है।</p>
<p>जाहिर है- धर्म के विरुद्ध अधार्मिक शक्तियों के इस अनैतिक अवांछित गठजोड से न केवल देश के भीतर, अपितु दुनिया भर में प्राचीन देवासुर संग्राम का आधुनिक रुप निर्मित हो गया है, उसे ध्वस्त करना और ‘धर्म’ जो भारत का ‘स्वत्व’, अर्थात भारतीय राष्ट्रीयत्व है, उसको संरक्षित-संवर्द्धित करते रहना मेरे लेखन का ध्येय है। इस निमित्त विभिन्न पुस्तकों व सैकडों लेखों एवं सम-सामयिक टिप्पणियों-प्रतिक्रियाओं और भाषणों-व्याख्यानों के रुप में अनेकानेक दुर्लभ जानकारियां मिलेंगी आपको मेरे इस अंतर्जाल ठिकाने पर।</p>
<p>मेरा यह अभियान सर्वथा व्यक्तिगत होने के कारण संसाधनों के अभाव में जैसे-तैसे चल रहा है। अतएव आप अगर इस अभियान से सहमत हों और यह चाहते हों कि सनातन धर्म व भारत राष्ट्र का पुनरुत्थान हो, महान वैदिक सभ्यता-संस्कृति का उन्नयन हो, तो आपसे आर्थिक-नैतिक सहयोग अपेक्षित है।</p>
HTML;
$paragraphs = preg_split('/\n(?=<p>)/', $bio);

$block = static function (string $type, array $props, array $style = [], array $children = []): array {
    static $n = 0;
    return ['id' => 'b' . ++$n, 'type' => $type, 'props' => $props, 'style' => $style] + ($children ? ['children' => $children] : []);
};
$header = static fn(string $title, string $hindi, string $text = '', string $image = '') => $block('pageHeader', ['title' => $title, 'kicker' => $hindi, 'text' => $text, 'image' => $image]);
$btn = static fn(string $label, string $url, string $style = 'flame', string $icon = '') => compact('label', 'url', 'style', 'icon');
$list = static fn(string $resource, array $more = []) => $block('collection', $more + ['resource' => $resource, 'layout' => 'grid', 'columns' => 3, 'limit' => 9, 'show_filters' => true, 'show_search' => true, 'paginate' => true]);
$donateCta = $block('cta', ['kicker' => 'सहयोग', 'title' => 'आपसे आर्थिक-नैतिक सहयोग अपेक्षित है', 'text' => 'मेरा यह अभियान सर्वथा व्यक्तिगत होने के कारण संसाधनों के अभाव में जैसे-तैसे चल रहा है।', 'image' => '', 'buttons' => [$btn('Donate', '/donate', 'flame', 'HeartHandshake'), $btn('Order a book', '/books', 'outline', 'BookOpen')]], ['bg' => 'navy']);

$content = [
    'media' => [
        'portrait-ghat-reflective' => ['folder' => 'portraits', 'alt' => 'Manoj Jwala in a wool cap and glasses, hand to chin, in thought'],
        'portrait-ghat-profile' => ['folder' => 'portraits', 'alt' => 'Manoj Jwala seated on stone steps, looking to one side'],
        'portrait-ghat-outdoor' => ['folder' => 'portraits', 'alt' => 'Portrait of Manoj Jwala outdoors'],
        'portrait-microphone' => ['folder' => 'portraits', 'alt' => 'Manoj Jwala speaking at a microphone'],
        'reading-closeup' => ['folder' => 'portraits', 'alt' => 'Manoj Jwala reading aloud from a book'],
        'reading-secularitis' => ['folder' => 'portraits', 'alt' => 'Manoj Jwala reading his novel Secularitis'],
        'felicitation-14-april-2025' => ['folder' => 'events', 'alt' => 'Manoj Jwala receives a bouquet on stage, 14 April 2025'],
        'felicitation-14-april-2025-close' => ['folder' => 'events', 'alt' => 'Manoj Jwala being welcomed with flowers on stage'],
        'lecture-hall-address' => ['folder' => 'events', 'alt' => 'Manoj Jwala addresses a full lecture hall from the podium'],
        'ribbon-cutting-exhibition' => ['folder' => 'events', 'alt' => 'Ribbon cutting at the exhibition'],
        'viewing-exhibition' => ['folder' => 'events', 'alt' => 'Guests viewing exhibition panels on Dr. B. R. Ambedkar'],
        'lamp-lighting' => ['folder' => 'events', 'alt' => 'Lighting the ceremonial lamp beside a portrait of Dr. B. R. Ambedkar'],
        'school-karampahar-sahebganj' => ['folder' => 'community', 'alt' => 'Pupils gathered in the courtyard of the residential primary school at Karampahar, Sahebganj'],
        'cover-devasur-sangram' => ['folder' => 'books', 'alt' => 'Cover of देवासुर संग्राम का आधुनिक सरंजाम'],
        'cover-mahatma-ki-beti' => ['folder' => 'books', 'alt' => 'Cover of महात्मा की बेटी और सियासत'],
        'cover-safed-aatank' => ['folder' => 'books', 'alt' => 'Cover of सफेद-आतंक: ह्यूम से माईनो तक'],
        'cover-secularitis' => ['folder' => 'books', 'alt' => 'Cover of सेक्युलर्टाइटिस: गुजरात से दिल्ली तक'],
        'secularitis-full-jacket' => ['folder' => 'books', 'alt' => 'Full jacket of सेक्युलर्टाइटिस'],
        'mahatma-ki-beti-back-and-front' => ['folder' => 'books', 'alt' => 'Back and front covers of महात्मा की बेटी और सियासत'],
        'author-jacket-photo' => ['folder' => 'portraits', 'alt' => 'Author photo from the book jacket'],
        'clipping-mahatma-ke-sarathi' => ['folder' => 'press', 'alt' => 'Newspaper clipping: ‘महात्मा’ के सारथी और ‘गांधी’ की पालकी'],
        'clipping-america-britain-kashmir' => ['folder' => 'press', 'alt' => 'Newspaper clipping: अमेरिका व ब्रिटेन की चाल से कश्मीर हुआ बदहाल'],
        'clipping-arya-akraman' => ['folder' => 'press', 'alt' => 'हम हिंदुस्तानी, U.S.A., page 49: भारत पर ‘आर्य-आक्रमण’ का औपनिवेशिक वामपंथी प्रपंच तिरोहित'],
        'clipping-buddhi-bahadur' => ['folder' => 'press', 'alt' => 'हम हिंदुस्तानी, U.S.A., page 39: भारत के विरुद्ध भारतीय ‘बुद्धि-बहादुरों’ का बौद्धिक युद्ध'],
        'logo-dark' => ['folder' => 'brand', 'alt' => 'Manoj Jwala', 'lossless' => true], 'logo-light' => ['folder' => 'brand', 'alt' => 'Manoj Jwala', 'lossless' => true],
        'logo-mark-dark' => ['folder' => 'brand', 'alt' => 'Manoj Jwala', 'lossless' => true], 'logo-mark-light' => ['folder' => 'brand', 'alt' => 'Manoj Jwala', 'lossless' => true],
        'icon-light' => ['folder' => 'brand', 'alt' => 'Manoj Jwala', 'lossless' => true],
    ],

    'settings' => [
        'contact' => ['email' => 'info@manojjwala.com', 'phone' => '+91 62040 06897', 'phone_alt' => '+91 94313 08362', 'address' => "रांची रोड, रेड़मा\nडालटनगंज – 822101, झारखण्ड", 'publisher_name' => 'लेखनी प्रकाशन', 'publisher_address' => "2502/ए, नलवा गली\nपहाड़गंज, नई दिल्ली – 55", 'publisher_email' => 'lekhaneeprakashan@gmail.com'],
        'article_page' => ['author_image' => '@portrait-microphone'],
        'email' => ['from_email' => 'info@manojjwala.com'],
        'theme' => ['logo_dark' => '@logo-dark', 'logo_light' => '@logo-light', 'logo_mark' => '@logo-mark-light', 'favicon' => '@icon-light'],
        'seo' => ['og_image' => '@lecture-hall-address'],
        'footer' => [
            'columns' => [
                ['type' => 'about', 'title' => '', 'text' => 'पत्रकार, लेखक, साहित्यकार, विचारक। वर्ष 1987 से पत्रकारिता और लेखन में सक्रिय।'],
                ['type' => 'menu', 'title' => 'Explore', 'menu' => 'footer'],
                ['type' => 'menu', 'title' => 'Quick links', 'menu' => 'quick'],
                ['type' => 'books', 'title' => 'Books', 'limit' => 5],
                ['type' => 'contact', 'title' => 'Contact'],
            ],
            'bottom_links' => [['label' => 'Terms & conditions', 'url' => '/terms'], ['label' => 'Privacy policy', 'url' => '/privacy'], ['label' => 'Refunds & cancellation', 'url' => '/refunds'], ['label' => 'Shipping & delivery', 'url' => '/shipping'], ['label' => 'Site map', 'url' => '/sitemap']],
        ],
    ],

    'menus' => [
        ['name' => 'Main menu', 'location' => 'main', 'items' => [
            ['id' => 'm1', 'label' => 'Home', 'url' => '/'],
            ['id' => 'm2', 'label' => 'About', 'url' => '/about', 'feature' => 'quote', 'children' => [
                ['label' => 'Manoj Jwala', 'url' => '/about', 'description' => 'Who he is and why he writes', 'icon' => 'UserRound'], ['label' => 'Biography', 'url' => '/biography', 'description' => 'From Palamu to the national press', 'icon' => 'ScrollText'],
            ]],
            ['id' => 'm3', 'label' => 'Books', 'url' => '/books'],
            ['id' => 'm8', 'label' => 'Shop', 'url' => '/shop', 'feature' => 'books', 'children' => [
                ['label' => 'All books in the shop', 'url' => '/shop', 'description' => 'Prices, filters and offers', 'icon' => 'ShoppingBag'], ['label' => 'Saved books', 'url' => '/shop?saved=1', 'description' => 'The ones you marked with a heart', 'icon' => 'Heart'], ['label' => 'Cart', 'url' => '/cart', 'description' => 'Review and check out', 'icon' => 'ShoppingCart'], ['label' => 'Track an order', 'url' => '/track-order', 'description' => 'With your order number', 'icon' => 'PackageSearch'],
            ]],
            ['id' => 'm4', 'label' => 'Writing', 'url' => '/articles', 'feature' => 'articles', 'children' => [
                ['label' => 'Articles', 'url' => '/articles', 'description' => 'Essays on history, politics and society', 'icon' => 'PenLine'], ['label' => 'News & media coverage', 'url' => '/news', 'description' => 'In the press', 'icon' => 'Newspaper'],
            ]],
            ['id' => 'm5', 'label' => 'Multimedia', 'url' => '/videos', 'feature' => 'none', 'children' => [
                ['label' => 'Videos', 'url' => '/videos', 'description' => 'Lectures and discussions', 'icon' => 'Video'], ['label' => 'Podcasts', 'url' => '/podcasts', 'description' => 'Listen on the move', 'icon' => 'Podcast'], ['label' => 'Interviews', 'url' => '/interviews', 'description' => 'In conversation', 'icon' => 'Mic'], ['label' => 'Photo gallery', 'url' => '/gallery', 'description' => 'Portraits, events and press', 'icon' => 'Images'],
            ]],
            ['id' => 'm6', 'label' => 'Events', 'url' => '/events', 'feature' => 'events', 'children' => [
                ['label' => 'Events', 'url' => '/events', 'description' => 'Lectures and public programmes', 'icon' => 'CalendarDays'], ['label' => 'Activities', 'url' => '/activities', 'description' => 'Visits and community work', 'icon' => 'HeartHandshake'],
            ]],
            ['id' => 'm7', 'label' => 'Contact', 'url' => '/contact'],
        ]],
        ['name' => 'Footer: Explore', 'location' => 'footer', 'items' => [
            ['id' => 'f1', 'label' => 'About', 'url' => '/about'], ['id' => 'f9', 'label' => 'Biography', 'url' => '/biography'], ['id' => 'f2', 'label' => 'Articles', 'url' => '/articles'], ['id' => 'f3', 'label' => 'News & media', 'url' => '/news'], ['id' => 'f4', 'label' => 'Events', 'url' => '/events'], ['id' => 'f10', 'label' => 'Activities', 'url' => '/activities'], ['id' => 'f5', 'label' => 'Photo gallery', 'url' => '/gallery'],
        ]],
        ['name' => 'Footer: Quick links', 'location' => 'quick', 'items' => [
            ['id' => 'q1', 'label' => 'Shop', 'url' => '/shop'], ['id' => 'q2', 'label' => 'Track an order', 'url' => '/track-order'], ['id' => 'q8', 'label' => 'FAQs', 'url' => '/faqs'], ['id' => 'q3', 'label' => 'Videos', 'url' => '/videos'], ['id' => 'q4', 'label' => 'Podcasts', 'url' => '/podcasts'], ['id' => 'q5', 'label' => 'Interviews', 'url' => '/interviews'], ['id' => 'q6', 'label' => 'Donate', 'url' => '/donate'], ['id' => 'q7', 'label' => 'Contact', 'url' => '/contact'],
        ]],
    ],

    'categories' => [
        ['type' => 'article', 'name' => 'इतिहास', 'slug' => 'itihas'], ['type' => 'article', 'name' => 'राजनीति', 'slug' => 'rajniti'], ['type' => 'article', 'name' => 'विचार', 'slug' => 'vichar'],
        ['type' => 'news', 'name' => 'प्रकाशित लेख', 'slug' => 'prakashit-lekh'], ['type' => 'news', 'name' => 'कार्यक्रम', 'slug' => 'karyakram'],
        ['type' => 'book', 'name' => 'व्यंग्य-उपन्यास', 'slug' => 'vyangya-upanyas'], ['type' => 'book', 'name' => 'विचार-साहित्य', 'slug' => 'vichar-sahitya'], ['type' => 'book', 'name' => 'कविता', 'slug' => 'kavita'],
        ['type' => 'photo', 'name' => 'Portraits', 'slug' => 'portraits'], ['type' => 'photo', 'name' => 'Events', 'slug' => 'events'], ['type' => 'photo', 'name' => 'Community', 'slug' => 'community'], ['type' => 'photo', 'name' => 'In print', 'slug' => 'in-print'],
        ['type' => 'event', 'name' => 'व्याख्यान', 'slug' => 'vyakhyan'],
    ],

    'books' => [
        ['title' => 'महात्मा की बेटी और सियासत', 'title_roman' => 'Mahatma Ki Beti Aur Siyasat', 'slug' => 'mahatma-ki-beti-aur-siyasat', 'subtitle' => '‘हिन्द स्वराज’ की शताब्दी पर रचित पहला व्यंग्य-उपन्यास', 'category' => 'vyangya-upanyas', 'cover' => '@cover-mahatma-ki-beti', 'gallery' => ['@mahatma-ki-beti-back-and-front'],
            'excerpt' => 'महात्मा गांधी के ‘हिन्द स्वराज’ की शताब्दी पर रचित, हास्य-व्यंग्य शैली का बहुचर्चित उपन्यास।',
            'content' => '<p>महात्मा गांधी के ‘हिन्द स्वराज’ की शताब्दी पर रचित और अब तक तीन संस्करणों में प्रकाशित हास्य व्यंग्य शैली का बहुचर्चित उपन्यास। अपने भारत के वर्तमान हालातों पर हास्य-व्यंग्य से पूर्ण—</p><ul><li><strong>एक ऐसी गाथा,</strong> जिसमें है महात्माजी के हिन्द-स्वराज की विषम व्यथा और मीरा का, मीरा के लिए, मीरा द्वारा स्थापित शासनतंत्र की सियासी कथा।</li><li><strong>एक ऐसी किताब,</strong> जिसमें एक ऐतिहासिक प्रेम कहानी के जरिये महात्मा व मीरा के रहस्य-रोमांस, अध्यात्म दर्शन, इतिहास व रोमांच के साथ देश के कतिपय सियासी मसले हुए हैं बेनकाब और जिसमें साम्प्रदायिकता-धर्मनिरपेक्षता के गठजोड़ से ‘सेक्यूलर्टाइटिस’ नामक बीमारी का ऐसे हुआ है ईजाद कि ईलाज भी है लाजवाब।</li><li><strong>एक ऐसा उपन्यास,</strong> जो धारावाहिक शब्द-चित्र है, जिसे पढ़ने से चलचित्र देखने की अनुभूति होती है अनायास और जिसमें राष्ट्र की दशा-दिशा पर है गम्भीर हास परिहास।</li></ul>',
            'extract' => '<p>– लेकिन यह तो घोर अनैतिक है जी! संसद में समर्थन के बदले रिश्वत लेना और देना दोनों ही अनैतिक है।</p><p>– अनैतिक कैसे है? यह तो देश-सेवा है और देश-सेवा भी कहीं अनैतिक होती है, क्या? नटवर ने तुनकते हुए कहा।</p><p>– क्या कहा, देश-सेवा? रिश्वत लेना-देना देश-सेवा है? वाह! महात्माजी को भारी आश्चर्य हुआ कि रिश्वतखोरी देश-सेवा कैसे हो सकती है?</p><p>– अच्छा-छा-छा! तो देश-सेवा है यह सब! इसका मतलब कि जिसकी जितनी बड़ी अटैची वह उतना बड़ा देश-सेवक, नहीं? महात्माजी के मुख से व्यंग्योक्ति निकल पड़ी।</p>',
            'availability' => 'enquiry', 'publisher' => 'लेखनी प्रकाशन, नई दिल्ली', 'featured' => 1],
        ['title' => 'सेक्युलर्टाइटिस: गुजरात से दिल्ली तक', 'title_roman' => 'Secularitis: Gujarat Se Dilli Tak', 'slug' => 'secularitis-gujarat-se-dilli-tak', 'subtitle' => 'राजनीतिक व्यंग्य-उपन्यास', 'category' => 'vyangya-upanyas', 'cover' => '@cover-secularitis', 'gallery' => ['@secularitis-full-jacket'],
            'excerpt' => 'भारत की राजनीति में सेक्युलरिज्म के नाम पर व्याप्त भीषण अनर्थों को उलट कर धर्मनिरपेक्षता को यथार्थ प्रदान करने वाला राजनीतिक व्यंग्य-उपन्यास।',
            'content' => '<p>भारत की राजनीति में सेक्युलरिज्म के नाम पर व्याप्त भीषण अनर्थों को उलट कर धर्मनिरपेक्षता को यथार्थ प्रदान करने वाला राजनीतिक व्यंग्य-उपन्यास।</p>',
            'extract' => '<p>– …लेकिन ऐसा कैसे हो सकता है? हमें तो व्याकरण में हमारे मास्टर ने पढ़ाया था कि गुजरात संज्ञा है व्यक्तिवाचक और कर्त्ता के अनुसार क्रिया होती है निष्पादित, लेकिन आप तो गुजरात को क्रिया बता रहे है और कह रहे हैं कि क्रिया के अनुसार कर्त्ता होता है निर्धारित। महात्माजी ने विस्मयपूर्वक कहा–</p><p>– मैं ठीक कह रहा हूँ। गुजरात क्रिया है, संज्ञा नहीं और क्रिया के अनुसार मैडम उसका कर्त्ता करतीं है निर्धारित। धिग्गी के होठों पर कुटिलता यथावत थी।</p><p>– वाह! गुजरात संज्ञा से क्रिया हो गया! यह तो अनर्थ है। महात्माजी कूँढ़ने लगे… लेकिन क्रिया से कर्त्ता का निर्धारण आखिर कैसे होता है जी? आपकी मैडम कैसे करती हैं क्रिया के अनुसार उसका कर्त्ता सुनिश्चित? उन्हें भारी विस्मय हुआ।</p>',
            'availability' => 'available', 'price' => 500, 'isbn' => '978-81-923388-2-8', 'publisher' => 'लेखनी प्रकाशन, नई दिल्ली', 'featured' => 1],
        ['title' => 'देवासुर संग्राम का आधुनिक सरंजाम', 'title_roman' => 'Devasur Sangram Ka Aadhunik Saranjam', 'slug' => 'devasur-sangram-ka-aadhunik-saranjam', 'subtitle' => 'भारत के विरुद्ध पश्चिम के बौद्धिक षड्यंत्र', 'category' => 'vichar-sahitya', 'cover' => '@cover-devasur-sangram', 'excerpt' => 'भारत के विरुद्ध पश्चिम के बौद्धिक षड्यंत्रों पर मनोज ज्वाला की पुस्तक।', 'availability' => 'enquiry', 'featured' => 1],
        ['title' => 'सफेद-आतंक: ह्यूम से माईनो तक', 'title_roman' => 'Safed Aatank: Hume Se Maino Tak', 'slug' => 'safed-aatank-hume-se-maino-tak', 'subtitle' => 'ह्यूम से माईनो तक', 'category' => 'vichar-sahitya', 'cover' => '@cover-safed-aatank', 'excerpt' => 'ह्यूम से माईनो तक: एम. के. पाण्डेय (मनोज ज्वाला) की पुस्तक।', 'availability' => 'enquiry', 'featured' => 1],
        ['title' => 'जंग जिंदगी की', 'title_roman' => 'Jung Zindagi Ki', 'slug' => 'jung-zindagi-ki', 'subtitle' => 'कविता संग्रह', 'category' => 'kavita', 'excerpt' => 'मनोज ज्वाला का कविता संग्रह।', 'availability' => 'enquiry'],
        ['title' => 'भारत पुनरुत्थान: एक दैवीय अभियान', 'title_roman' => 'Bharat Punarutthan: Ek Daiviya Abhiyan', 'slug' => 'bharat-punarutthan-ek-daiviya-abhiyan', 'category' => 'vichar-sahitya', 'excerpt' => 'प्रकाशनाधीन पुस्तक।', 'availability' => 'forthcoming'],
        // Announced as forthcoming on an older jacket; kept as drafts until the author confirms where they stand.
        ['title' => 'महात्मा की बेटी और विरासत', 'title_roman' => 'Mahatma Ki Beti Aur Virasat', 'slug' => 'mahatma-ki-beti-aur-virasat', 'subtitle' => 'उपन्यास', 'category' => 'vyangya-upanyas', 'availability' => 'forthcoming', 'status' => 'draft'],
        ['title' => 'महात्मा की बेटी और वसीयत', 'title_roman' => 'Mahatma Ki Beti Aur Vasiyat', 'slug' => 'mahatma-ki-beti-aur-vasiyat', 'subtitle' => 'उपन्यास', 'category' => 'vyangya-upanyas', 'availability' => 'forthcoming', 'status' => 'draft'],
        ['title' => 'लोकतंत्र के अभिमन्यु', 'title_roman' => 'Loktantra Ke Abhimanyu', 'slug' => 'loktantra-ke-abhimanyu', 'category' => 'vichar-sahitya', 'availability' => 'forthcoming', 'status' => 'draft'],
    ],

    'articles' => [
        ['title' => 'भारत के विरुद्ध भारतीय ‘बुद्धि-बहादुरों’ का बौद्धिक युद्ध', 'slug' => 'bharat-ke-viruddh-buddhi-bahaduron-ka-bauddhik-yuddh', 'category' => 'vichar', 'clipping' => '@clipping-buddhi-bahadur', 'publication' => 'हम हिंदुस्तानी, U.S.A.', 'issue_label' => '1–7 नवंबर 2019, पृष्ठ 39', 'published_at' => '2019-11-01 00:00:00', 'featured' => 1,
            'excerpt' => 'मुट्ठी भर अंग्रेज इंग्लैण्ड से कई गुणा विशाल भारत पर शासन करने में इसी कारण सफल हो पाए, क्योंकि उनकी सेना और पुलिस में नब्बे प्रतिशत से अधिक लोग भारतीय ही थे।',
            'content' => '<p>मुट्ठी भर अंग्रेज इंग्लैण्ड से कई गुणा विशाल भारत पर शासन करने में इसी कारण सफल हो पाए, क्योंकि उनकी सेना और पुलिस में नब्बे प्रतिशत से अधिक लोग भारतीय ही थे। छल-छद्म की रीति व कुटिल कूटनीति से भारतीय राजाओं-रजवाडों का सहयोग-समर्थन और अंग्रेजी पढे-लिखे लोगों के अंग्रेज-परस्त प्रशिक्षण से निर्मित जन-मन में अंग्रेज-नस्ल की श्रेष्ठता का भाव भर कर यहां शासन व विभाजन करने में सफल रहे वे लोग आजाद भारत को भी अपनी उसी नीति से शासित व विभाजित करने में लगे हुए हैं।</p><p>इसके लिए अब वे औपनिवेशिक सेना-पुलिस के भारतीय जवानों का नहीं, बल्कि असैनिक शैक्षणिक-अकादमिक संस्थानों के भारतीय ‘बौद्धिक बहादुरों’ का इस्तेमाल कर रहे हैं।</p>'],
        ['title' => 'भारत पर ‘आर्य-आक्रमण’ का औपनिवेशिक वामपंथी प्रपंच तिरोहित', 'slug' => 'bharat-par-arya-aakraman-ka-prapanch-tirohit', 'category' => 'itihas', 'clipping' => '@clipping-arya-akraman', 'publication' => 'हम हिंदुस्तानी, U.S.A.', 'issue_label' => '27 सितंबर – 3 अक्टूबर 2019, पृष्ठ 49', 'published_at' => '2019-09-27 00:00:00', 'featured' => 1,
            'excerpt' => 'भारत के मूल निवासी ‘आर्य’ हैं तथा पृथ्वी पर आर्यों के उद्भव का मूल-स्थान भारत ही है; अर्थात आर्य लोग बाहर के किसी दूर-देश की सीमा लांघ कर भारत नहीं आये।',
            'content' => '<p>भारत के मूल निवासी ‘आर्य’ हैं तथा पृथ्वी पर आर्यों के उद्भव का मूल-स्थान भारत ही है; अर्थात आर्य लोग बाहर के किसी दूर-देश की सीमा लांघ कर भारत नहीं आये, बल्कि भारत से ही दुनिया के अन्य देशों में जा कर सभ्यता स्थापित-विकसित किये, यह सत्य हडप्पा-सभ्यता से भी पुरानी ‘राखीगढी सभ्यता’ के अवशेषों की अभी हाल ही में हुई शिनाख्त के आधार पर स्थापित हो चुकी है।</p>'],
        ['title' => 'अमेरिका व ब्रिटेन की चाल से कश्मीर हुआ बदहाल', 'slug' => 'america-britain-ki-chaal-se-kashmir-hua-badhaal', 'category' => 'itihas', 'clipping' => '@clipping-america-britain-kashmir', 'published_at' => '2019-08-01 00:00:00',
            'excerpt' => 'जम्मू-कश्मीर का जो हाल एक जटिल समस्या के रुप में हमारे सामने है वह वस्तुतः ब्रिटिश-अमेरिकी साम्राज्यवादी कूटनीति के क्रियान्वयन का परिणाम है।',
            'content' => '<p>जम्मू-कश्मीर का जो हाल एक जटिल समस्या के रुप में हमारे सामने है वह वस्तुतः ब्रिटिश-अमेरिकी साम्राज्यवादी कूटनीति के क्रियान्वयन का परिणाम है। इसकी शुरुआत उन्हीं दिनों हो गई थी, जब ईस्ट इंडिया कंपनी ने जम्मू-कश्मीर के महाराजा गुलाब सिंह के दरबार में एक अंग्रेज रेजीमेंट को दाखिल करने की चाल चली।</p><p>अंग्रेजों का उद्देश्य इसके गिलगित-क्षेत्र को अपने कब्जे में करना था। उनकी मंशा यह थी कि भविष्य में दक्षिण-पूर्व एशिया की सैन्य निगरानी तथा सोवियत रूस व चीन की घेराबन्दी के लिए ब्रिटिश अमेरिकी सैन्य गतिविधियों के संचालनार्थ एक सुविधाजनक इलाका हासिल हो जाएगा।</p>'],
        ['title' => '‘महात्मा’ के सारथी और ‘गांधी’ की पालकी', 'slug' => 'mahatma-ke-sarathi-aur-gandhi-ki-palki', 'category' => 'rajniti', 'clipping' => '@clipping-mahatma-ke-sarathi', 'published_at' => '2019-07-25 00:00:00',
            'excerpt' => 'चालू वर्ष 2019 महात्मा गांधी की 150वीं जयन्ती का वर्ष है। इस उपलक्ष्य में भाजपाई केन्द्र सरकार और भारतीय जनता पार्टी, दोनों की ओर से कई कार्यक्रम आयोजित किये गए हैं।',
            'content' => '<p>मालूम हो कि चालू वर्ष- 2019 महात्मा गांधी की 150वीं जयन्ती का वर्ष है। इस उपलक्ष्य में भाजपाई केन्द्र सरकार और भारतीय जनता पार्टी, दोनों की ओर से कई तत्सम्बन्धी कार्यक्रम आयोजित किये गए हैं, जिनकी शुरुआत आगामी 02 अक्टूबर से होने वाली है। प्रधानमंत्री नरेन्द्र मोदी ने भाजपा के सभी सांसदों को निर्देशित किया है कि वे महात्मा गांधी की 150वीं जयंती पर अपने-अपने क्षेत्र में 150 किलोमीटर पैदल यात्रा करें और गांधीजी के विचारों को फैलायें। भाजपा-सांसदों की वह पैदल यात्रा 02 अक्टूबर गांधी जयंती से शुरू हो कर 31 अक्टूबर पटेल जयंती तक चलेगी।</p><p>इस प्रस्तावित यात्रा के खास भाजपाई निहितार्थ और कांग्रेसी फलितार्थ हैं। अर्थात उस यात्रा से उद्देश्य तो सधेगा भाजपा का, लेकिन उसका फल कांग्रेस को चखना पडेगा। वह फल मीठा होगा या कड़वा, यह विचारणीय है।</p>'],
    ],

    'news' => [
        ['title' => 'राजस्थान केन्द्रीय विश्वविद्यालय में मुख्य अतिथि रहे मनोज ज्वाला', 'slug' => 'rajasthan-kendriya-vishwavidyalaya-mukhya-atithi', 'category' => 'karyakram', 'cover' => '@felicitation-14-april-2025', 'published_at' => '2025-04-14 00:00:00', 'featured' => 1, 'excerpt' => '14 अप्रैल 2025 को विश्वविद्यालय के कार्यक्रम में प्रदर्शनी का उद्घाटन, दीप-प्रज्वलन और उद्बोधन।', 'content' => '<p>14 अप्रैल 2025 को राजस्थान केन्द्रीय विश्वविद्यालय में डॉ. बी. आर. आंबेडकर पर केन्द्रित कार्यक्रम में मनोज ज्वाला मुख्य अतिथि के रूप में सम्मिलित हुए। <a href="/events/dr-ambedkar-karyakram-rajasthan-kendriya-vishwavidyalaya">कार्यक्रम के चित्र देखें</a>।</p>'],
        ['title' => 'अमेरिका के साप्ताहिक ‘हम हिंदुस्तानी’ में प्रकाशित लेख', 'slug' => 'hum-hindustani-usa-mein-prakashit-lekh', 'category' => 'prakashit-lekh', 'cover' => '@clipping-arya-akraman', 'outlet' => 'हम हिंदुस्तानी, U.S.A.', 'published_at' => '2019-11-01 00:00:00', 'excerpt' => '27 सितंबर – 3 अक्टूबर 2019 और 1–7 नवंबर 2019 के अंकों में मनोज ज्वाला के दो लेख।', 'content' => '<p>‘हम हिंदुस्तानी, U.S.A.’ में मनोज ज्वाला के दो लेख प्रकाशित हुए:</p><ul><li><a href="/articles/bharat-par-arya-aakraman-ka-prapanch-tirohit">भारत पर ‘आर्य-आक्रमण’ का औपनिवेशिक वामपंथी प्रपंच तिरोहित</a> (27 सितंबर – 3 अक्टूबर 2019, पृष्ठ 49)</li><li><a href="/articles/bharat-ke-viruddh-buddhi-bahaduron-ka-bauddhik-yuddh">भारत के विरुद्ध भारतीय ‘बुद्धि-बहादुरों’ का बौद्धिक युद्ध</a> (1–7 नवंबर 2019, पृष्ठ 39)</li></ul>'],
    ],

    'events' => [
        ['title' => 'डॉ. बी. आर. आंबेडकर पर कार्यक्रम, राजस्थान केन्द्रीय विश्वविद्यालय', 'slug' => 'dr-ambedkar-karyakram-rajasthan-kendriya-vishwavidyalaya', 'category' => 'vyakhyan', 'cover' => '@lecture-hall-address', 'gallery' => ['@felicitation-14-april-2025', '@lecture-hall-address', '@ribbon-cutting-exhibition', '@viewing-exhibition', '@lamp-lighting'], 'venue' => 'राजस्थान केन्द्रीय विश्वविद्यालय', 'role' => 'मुख्य अतिथि', 'starts_at' => '2025-04-14 00:00:00', 'published_at' => '2025-04-14 00:00:00', 'featured' => 1, 'excerpt' => '14 अप्रैल 2025 के कार्यक्रम में मनोज ज्वाला मुख्य अतिथि रहे। प्रदर्शनी का उद्घाटन, दीप-प्रज्वलन और सभागार में उद्बोधन।', 'content' => '<p>14 अप्रैल 2025, सोमवार को राजस्थान केन्द्रीय विश्वविद्यालय में डॉ. बी. आर. आंबेडकर पर केन्द्रित कार्यक्रम आयोजित हुआ। मनोज ज्वाला इसमें मुख्य अतिथि के रूप में सम्मिलित हुए।</p><p>कार्यक्रम में प्रदर्शनी का उद्घाटन और अवलोकन, दीप-प्रज्वलन तथा सभागार में उद्बोधन हुआ।</p>'],
    ],
    'activities' => [
        ['title' => 'आदिम जनजाति आवासीय प्राथमिक विद्यालय, करमपहाड़', 'slug' => 'aavasiya-prathmik-vidyalaya-karampahar-sahebganj', 'cover' => '@school-karampahar-sahebganj', 'gallery' => ['@school-karampahar-sahebganj'], 'venue' => 'आदिम जनजाति आवासीय प्राथमिक विद्यालय, करमपहाड़', 'city' => 'साहेबगंज, झारखण्ड', 'starts_at' => '2026-03-12 00:00:00', 'published_at' => '2026-03-12 00:00:00', 'featured' => 1, 'excerpt' => 'साहेबगंज (झारखण्ड) के करमपहाड़ स्थित आवासीय विद्यालय में विद्यार्थियों के साथ।', 'content' => '<p>झारखण्ड सरकार के कल्याण विभाग के अंतर्गत साहेबगंज जिले के करमपहाड़ स्थित आदिम जनजाति आवासीय प्राथमिक विद्यालय में विद्यार्थियों के साथ। मार्च 2026।</p>'],
    ],

    'photos' => [
        ['title' => 'सभागार में उद्बोधन', 'image' => '@lecture-hall-address', 'category' => 'events', 'taken_on' => '2025-04-14', 'location' => 'राजस्थान केन्द्रीय विश्वविद्यालय', 'featured' => 1], ['title' => 'मंच पर स्वागत', 'image' => '@felicitation-14-april-2025', 'category' => 'events', 'taken_on' => '2025-04-14', 'location' => 'राजस्थान केन्द्रीय विश्वविद्यालय', 'featured' => 1],
        ['title' => 'चिंतन', 'image' => '@portrait-ghat-reflective', 'category' => 'portraits', 'taken_on' => '2018-01-13', 'featured' => 1], ['title' => '‘सेक्युलर्टाइटिस’ का पाठ', 'image' => '@reading-secularitis', 'category' => 'portraits', 'taken_on' => '2018-01-13', 'featured' => 1],
        ['title' => 'विद्यार्थियों के साथ, करमपहाड़', 'image' => '@school-karampahar-sahebganj', 'category' => 'community', 'taken_on' => '2026-03-12', 'location' => 'साहेबगंज, झारखण्ड', 'featured' => 1], ['title' => 'प्रदर्शनी का उद्घाटन', 'image' => '@ribbon-cutting-exhibition', 'category' => 'events', 'taken_on' => '2025-04-14', 'location' => 'राजस्थान केन्द्रीय विश्वविद्यालय', 'featured' => 1],
        ['title' => 'प्रदर्शनी का अवलोकन', 'image' => '@viewing-exhibition', 'category' => 'events', 'taken_on' => '2025-04-14', 'location' => 'राजस्थान केन्द्रीय विश्वविद्यालय'], ['title' => 'दीप-प्रज्वलन', 'image' => '@lamp-lighting', 'category' => 'events', 'taken_on' => '2025-04-14', 'location' => 'राजस्थान केन्द्रीय विश्वविद्यालय', 'featured' => 1],
        ['title' => 'पुस्तक-पाठ', 'image' => '@reading-closeup', 'category' => 'portraits', 'taken_on' => '2018-01-13'], ['title' => 'माइक पर', 'image' => '@portrait-microphone', 'category' => 'portraits'], ['title' => 'घाट पर', 'image' => '@portrait-ghat-profile', 'category' => 'portraits', 'taken_on' => '2018-01-13'], ['title' => 'पोर्ट्रेट', 'image' => '@portrait-ghat-outdoor', 'category' => 'portraits', 'taken_on' => '2018-01-13'],
        ['title' => 'हम हिंदुस्तानी, U.S.A., नवंबर 2019', 'image' => '@clipping-buddhi-bahadur', 'category' => 'in-print', 'taken_on' => '2019-11-01'], ['title' => 'हम हिंदुस्तानी, U.S.A., सितंबर 2019', 'image' => '@clipping-arya-akraman', 'category' => 'in-print', 'taken_on' => '2019-09-27'], ['title' => 'अमेरिका व ब्रिटेन की चाल से कश्मीर हुआ बदहाल', 'image' => '@clipping-america-britain-kashmir', 'category' => 'in-print'], ['title' => '‘महात्मा’ के सारथी और ‘गांधी’ की पालकी', 'image' => '@clipping-mahatma-ke-sarathi', 'category' => 'in-print'],
        ['title' => 'सेक्युलर्टाइटिस का पूरा आवरण', 'image' => '@secularitis-full-jacket', 'category' => 'in-print'],
    ],

    'timeline' => [
        ['period' => 'जन्म', 'title' => 'रेड़मा, डालटनगंज', 'body' => 'अविभाजित बिहार (अब झारखण्ड) के पलामू जिला अंतर्गत डालटनगंज के रेड़मा गांव में जन्म। पिता श्री वशिष्ठ पाण्डेय, माता श्रीमती नन्दकिशोरी देवी। पैतृक घर ग्राम सुग्गी अर्का, जिला पलामू।'],
        ['period' => 'शिक्षा', 'title' => 'सुग्गी अर्का से डालटनगंज तक', 'body' => 'दादा स्व. जगदीश पाण्डेय व दादी स्व. दौलती देवी के सान्निध्य में सुग्गी अर्का प्राथमिक विद्यालय से प्रारम्भिक शिक्षा। गिरिवर उच्च विद्यालय, डालटनगंज से मैट्रिक। गणेश लाल अग्रवाल महाविद्यालय, डालटनगंज से स्नातक।'],
        ['period' => 'दीक्षा', 'title' => 'युग निर्माण मिशन', 'body' => 'युग-ऋषि, वेदमूर्ति तपोनिष्ठ पण्डित श्रीराम शर्मा आचार्य व माता भगवती देवी शर्मा के युग निर्माण मिशन में दीक्षित।'],
        ['period' => '1987', 'title' => 'पत्रकारिता-लेखन का आरम्भ', 'body' => 'वर्ष 1987 से पत्रकारिता-लेखन में सक्रिय।'],
        ['period' => '11 वर्ष', 'title' => 'दैनिक प्रभात खबर, रांची', 'body' => 'रांची (झारखण्ड) से प्रकाशित दैनिक प्रभात खबर के समाचार-प्रतिनिधि।'],
        ['period' => '3 वर्ष', 'title' => 'दैनिक हिन्दुस्तान, पलामू', 'body' => 'दैनिक हिन्दुस्तान (रांची) के पलामू प्रमण्डलीय कार्यालय में समाचार-उपसम्पादक के रूप में गम्भीर लेखन। कई पत्र-पत्रिकाओं में जनसरोकारों व राष्ट्रीय मुद्दों पर चिंतन-विश्लेषण-आलेख प्रकाशित।'],
        ['period' => 'समाचार एजेंसी', 'title' => 'हिन्दुस्तान समाचार', 'body' => 'बहुभाषी राष्ट्रीय समाचार एजेंसी हिन्दुस्तान समाचार से सम्बद्ध।'],
        ['period' => '2019', 'title' => 'हम हिंदुस्तानी, U.S.A.', 'body' => 'सितंबर और नवंबर 2019 के अंकों में इतिहास और विचार पर लेख प्रकाशित।'],
        ['period' => '14 अप्रैल 2025', 'title' => 'मुख्य अतिथि, राजस्थान केन्द्रीय विश्वविद्यालय', 'body' => 'डॉ. बी. आर. आंबेडकर पर केन्द्रित कार्यक्रम में प्रदर्शनी का उद्घाटन और उद्बोधन।'],
    ],

    // Only sentences that are fully legible on the photographed back cover; "…" marks where the photo cuts the text.
    'testimonials' => [
        ['name' => 'डॉ. शत्रुघ्न प्रसाद', 'designation' => 'राष्ट्रीय पुरस्कारों से सम्मानित लेखक व वरिष्ठ समालोचक; भू.पू. हिन्दी विभागाध्यक्ष, किसान कॉलेज, नालंदा', 'quote' => '… लगता है कि यह कृति उपन्यास-लेखन की एक नई दिशा-दृष्टि है।'],
        ['name' => 'सच्चिदानंद जोशी', 'designation' => 'कुलपति, कुशाभाऊ ठाकरे पत्रकारिता एवं जनसंचार विश्वविद्यालय, रायपुर', 'quote' => '… ‘हिन्द स्वराज’ की शताब्दी पर इस उपन्यास का प्रकाशन महत्वपूर्ण है।'],
        ['name' => 'अरुण कुमार सिंह, भा.प्र.से.', 'designation' => 'कृषि एवं गन्ना विकास विभाग, झारखण्ड सरकार', 'quote' => 'हास्य-व्यंग्य शैली में लिखा होने के कारण यह रोचक तो है ही …'],
    ],

    // How things work on this website. Nothing here is a statement about the author; the questions about him are in seo.php.
    'faqs' => [
        ['question' => 'How do I order a book marked “Price on enquiry”?', 'answer' => 'Open the book and choose “Enquire about this book”. Your message reaches us directly and we reply with the price and delivery details.', 'topic' => 'shop'],
        ['question' => 'How can I follow my order?', 'answer' => 'Use the link in your order email, or open Track an order and enter your order number with the email address or mobile number you ordered with.', 'topic' => 'shop'],
        ['question' => 'How do I invite Manoj Jwala to speak?', 'answer' => 'Write through the contact form and choose “Invite to speak”. Please mention the date, city, venue and subject.', 'topic' => 'contact'],
        ['question' => 'May I republish an article?', 'answer' => 'Please ask first through the contact form, and mention where you would like to publish it.', 'topic' => 'articles'],
        ['question' => 'How do I get a receipt for my contribution?', 'answer' => 'As soon as your contribution has been received, a PDF receipt goes to your email. You can also download it at any time from the page of your contribution. The link to that page is in the same email.', 'topic' => 'donate'],
        ['question' => 'I paid by UPI or bank transfer. What happens next?', 'answer' => 'Enter the transaction reference in the form. Once the amount is matched, the status on your page changes to received.', 'topic' => 'donate'],
        ['question' => 'What if a book arrives damaged, or is the wrong one?', 'answer' => 'The page Refunds & cancellation says what to do and how money is returned. Please keep a photo of the parcel and the book.', 'topic' => 'shop'],
        ['question' => 'Can I make the text of an article larger?', 'answer' => 'Yes. The buttons above every article make the letters smaller or larger and change the page to white, yellow or dark. Your choice stays on your device.', 'topic' => 'articles'],
        ['question' => 'Can I listen to an article?', 'answer' => 'Yes, if your phone or computer has a Hindi voice. Press “लेख सुनें” above the article. The paragraph being read is marked in the text.', 'topic' => 'articles'],
        ['question' => 'Where can I see an article as it was printed?', 'answer' => 'When we have the cutting from the newspaper, it stands beside the article. Press it to open and enlarge it.', 'topic' => 'articles'],
        ['question' => 'How do I hear about new writing?', 'answer' => 'Enter your email address in the newsletter field at the bottom of any page. Every newsletter has a link to leave the list.', 'topic' => 'general'],
    ],

    'forms' => [
        ['name' => 'Contact', 'slug' => 'contact', 'submit_label' => 'Send message', 'success_message' => 'Thank you. Your message has been received.', 'fields' => [
            ['name' => 'name', 'label' => 'Your name', 'type' => 'text', 'required' => true, 'half' => true], ['name' => 'email', 'label' => 'Email', 'type' => 'email', 'required' => true, 'half' => true], ['name' => 'phone', 'label' => 'Phone', 'type' => 'tel', 'required' => false, 'half' => true],
            ['name' => 'topic', 'label' => 'About', 'type' => 'select', 'options' => 'General question, Invite to speak, Book order, Media and interviews, Support the work', 'required' => true, 'half' => true], ['name' => 'message', 'label' => 'Message', 'type' => 'textarea', 'required' => true],
        ]],
        ['name' => 'Book enquiry', 'slug' => 'book-enquiry', 'submit_label' => 'Send enquiry', 'success_message' => 'Thank you. We will reply with the price and delivery details.', 'fields' => [
            ['name' => 'book', 'label' => 'Book', 'type' => 'text', 'required' => true], ['name' => 'name', 'label' => 'Your name', 'type' => 'text', 'required' => true, 'half' => true], ['name' => 'phone', 'label' => 'Phone', 'type' => 'tel', 'required' => true, 'half' => true], ['name' => 'email', 'label' => 'Email', 'type' => 'email', 'required' => true, 'half' => true], ['name' => 'copies', 'label' => 'Copies', 'type' => 'text', 'required' => false, 'half' => true], ['name' => 'message', 'label' => 'City and message', 'type' => 'textarea', 'required' => false],
        ]],
    ],

    // The opening of the home page. All words and pictures are the site's own.
    'banners' => [
        ['name' => 'Opening: सच का झूठ', 'place' => 'home', 'kicker' => 'मनोज ज्वाला · पत्रकार, लेखक, साहित्यकार, विचारक', 'title' => 'सच का झूठ', 'title_accent' => 'और झूठ का सच', 'text' => 'इतिहास व राजनीति के प्रचारित-प्रायोजित सच का झूठ और झूठ का सच उजागर करने का बौद्धिक अभियान।', 'image' => '@portrait-ghat-reflective', 'image_alt' => 'Portrait of Manoj Jwala', 'buttons' => [$btn('Browse the books', '/books', 'flame', 'BookOpen'), $btn('About Manoj Jwala', '/about', 'outline')], 'layout' => 'orbit', 'height' => 'lg', 'effect' => 'rise', 'sort' => 1, 'status' => 'published'],
        ['name' => 'Book: सेक्युलर्टाइटिस', 'place' => 'home', 'kicker' => 'राजनीतिक व्यंग्य-उपन्यास', 'title' => 'सेक्युलर्टाइटिस', 'title_accent' => 'गुजरात से दिल्ली तक', 'text' => 'भारत की राजनीति में सेक्युलरिज्म के नाम पर व्याप्त भीषण अनर्थों को उलट कर धर्मनिरपेक्षता को यथार्थ प्रदान करने वाला राजनीतिक व्यंग्य-उपन्यास।', 'image' => '@cover-secularitis', 'image_alt' => 'Cover of सेक्युलर्टाइटिस', 'buttons' => [$btn('See the book', '/books/secularitis-gujarat-se-dilli-tak', 'flame', 'BookOpen'), $btn('All books', '/shop', 'outline')], 'layout' => 'cover', 'tone' => 'light', 'height' => 'lg', 'effect' => 'rise', 'sort' => 2, 'status' => 'published'],
        ['name' => 'Event: राजस्थान केन्द्रीय विश्वविद्यालय', 'place' => 'home', 'kicker' => 'राजस्थान केन्द्रीय विश्वविद्यालय', 'title' => 'सभागार में उद्बोधन', 'text' => '14 अप्रैल 2025 के कार्यक्रम में मनोज ज्वाला मुख्य अतिथि रहे। प्रदर्शनी का उद्घाटन, दीप-प्रज्वलन और सभागार में उद्बोधन।', 'image' => '@lecture-hall-address', 'image_alt' => 'Manoj Jwala addresses a full lecture hall from the podium', 'focus' => 'right bottom', 'buttons' => [$btn('See the programme', '/events/dr-ambedkar-karyakram-rajasthan-kendriya-vishwavidyalaya', 'flame', 'CalendarDays'), $btn('Invite to speak', '/contact', 'outline')], 'layout' => 'left', 'height' => 'lg', 'shade' => 80, 'effect' => 'rise', 'sort' => 3, 'status' => 'published'],
    ],

    'shipping_zones' => [['name' => 'All India', 'base_rate' => 0, 'per_extra_item' => 0, 'sort' => 100]],

    'popups' => [['name' => 'Newsletter invitation (example, switched off)', 'type' => 'slide_in', 'title' => 'नए लेख, सीधे ईमेल पर', 'body' => 'Articles, books and events as they are published.', 'form_slug' => 'newsletter', 'trigger_type' => 'scroll', 'trigger_value' => 50, 'frequency' => 'week', 'show_on' => '/articles*, /news*', 'status' => 'draft']],

    'pages' => [
        ['title' => 'Home', 'slug' => 'home', 'blocks' => [
            $block('hero', ['kicker' => 'मनोज ज्वाला · पत्रकार, लेखक, साहित्यकार, विचारक', 'title' => 'सच का झूठ', 'title_accent' => 'और झूठ का सच', 'text' => 'इतिहास व राजनीति के प्रचारित-प्रायोजित सच का झूठ और झूठ का सच उजागर करने का बौद्धिक अभियान।', 'image' => '@portrait-ghat-reflective', 'image_alt' => 'Portrait of Manoj Jwala', 'caption' => 'वर्ष 1987 से लेखन में सक्रिय', 'buttons' => [$btn('Browse the books', '/books', 'flame', 'BookOpen'), $btn('About Manoj Jwala', '/about', 'outline')]], ['bg' => 'navy']),
            $block('marquee', ['label' => 'Written for', 'items' => [['text' => 'दैनिक प्रभात खबर'], ['text' => 'दैनिक हिन्दुस्तान'], ['text' => 'हिन्दुस्तान समाचार'], ['text' => 'हम हिंदुस्तानी, U.S.A.']]], ['bg' => 'cream']),
            $block('books', ['kicker' => 'पुस्तकें', 'title' => 'Books', 'text' => 'Satirical novels, essays and poetry in Hindi.', 'layout' => 'carousel', 'limit' => 8, 'link_label' => 'All books', 'link_url' => '/books'], ['bg' => 'paper']),
            $block('imageText', ['image' => '@portrait-microphone', 'image_alt' => 'Manoj Jwala speaking at a microphone', 'side' => 'left', 'kicker' => 'मैं जो हूं', 'title' => 'A journalist who questions the accepted story', 'html' => '<p>मेरा यह अभियान सर्वथा व्यक्तिक है और इस कारण मैं अपना सर्वस्व गंवा चुका हूं।</p><p>इस निमित्त विभिन्न पुस्तकों व सैकडों लेखों एवं सम-सामयिक टिप्पणियों-प्रतिक्रियाओं और भाषणों-व्याख्यानों के रुप में अनेकानेक दुर्लभ जानकारियां मिलेंगी आपको मेरे इस अंतर्जाल ठिकाने पर।</p>', 'buttons' => [$btn('Read the biography', '/biography', 'navy')]], ['bg' => 'cream']),
            $block('stats', ['count' => true, 'items' => [['value' => '1987', 'label' => 'से पत्रकारिता-लेखन में सक्रिय'], ['value' => '11 वर्ष', 'label' => 'दैनिक प्रभात खबर के समाचार-प्रतिनिधि'], ['value' => '3 वर्ष', 'label' => 'दैनिक हिन्दुस्तान में समाचार-उपसम्पादक'], ['value' => '5', 'label' => 'प्रकाशित पुस्तकें']]], ['bg' => 'navy', 'pad' => 'sm']),
            $block('collection', ['resource' => 'articles', 'kicker' => 'लेख', 'title' => 'Articles', 'text' => 'Essays as they appeared in print.', 'layout' => 'stack', 'limit' => 4, 'link_label' => 'All articles', 'link_url' => '/articles', 'hide_if_empty' => true], ['bg' => 'paper']),
            $block('testimonials', ['kicker' => 'पाठकीय सम्मति', 'title' => 'On ‘महात्मा की बेटी और सियासत’', 'limit' => 6], ['bg' => 'cream']),
            $block('collection', ['resource' => 'videos', 'kicker' => 'वीडियो', 'title' => 'Videos', 'layout' => 'carousel', 'limit' => 6, 'link_label' => 'All videos', 'link_url' => '/videos', 'hide_if_empty' => true], ['bg' => 'navy']),
            $block('collection', ['resource' => 'events', 'kicker' => 'कार्यक्रम', 'title' => 'Events', 'layout' => 'feature', 'limit' => 3, 'link_label' => 'All events', 'link_url' => '/events', 'hide_if_empty' => true], ['bg' => 'paper']),
            $block('gallery', ['kicker' => 'चित्र', 'title' => 'Photo gallery', 'limit' => 7, 'featured' => true, 'link_label' => 'Open the gallery', 'link_url' => '/gallery'], ['bg' => 'cream']),
            $donateCta,
        ]],
        ['title' => 'About Manoj Jwala', 'slug' => 'about', 'blocks' => [
            $header('मनोज ज्वाला', '(एम. के. पाण्डेय)', 'पत्रकार, लेखक, साहित्यकार, विचारक, अन्वेषक', '@portrait-ghat-profile'),
            $block('imageText', ['image' => '@portrait-ghat-reflective', 'image_alt' => 'Manoj Jwala in thought', 'side' => 'right', 'kicker' => 'लेखनी प्रतिष्ठान', 'title' => 'मैं जो हूं', 'html' => $paragraphs[0] . $paragraphs[1]], ['bg' => 'paper']),
            $block('quote', ['quote' => 'आज के भारत एवं भारतीय समाज की सभी समस्याओं की जड यहां की मौजुदा राजनीति है।', 'name' => 'मनोज ज्वाला', 'role' => ''], ['bg' => 'navy']),
            $block('richText', ['html' => $paragraphs[2] . $paragraphs[3] . $paragraphs[4], 'columns' => 2], ['bg' => 'paper']),
            $block('stats', ['items' => [['value' => '1987', 'label' => 'से पत्रकारिता-लेखन में सक्रिय'], ['value' => '11 वर्ष', 'label' => 'दैनिक प्रभात खबर'], ['value' => '3 वर्ष', 'label' => 'दैनिक हिन्दुस्तान'], ['value' => '5', 'label' => 'प्रकाशित पुस्तकें']]], ['bg' => 'cream', 'pad' => 'sm']),
            $block('books', ['kicker' => 'पुस्तकें', 'title' => 'Books', 'layout' => 'carousel', 'limit' => 8, 'link_label' => 'All books', 'link_url' => '/books'], ['bg' => 'paper']),
            $block('faq', ['title' => 'Questions about Manoj Jwala', 'topic' => 'about'], ['bg' => 'cream']),
            $donateCta,
        ]],
        ['title' => 'Biography', 'slug' => 'biography', 'blocks' => [
            $header('Biography', 'लेखक-परिचय', 'मूल नाम एम. के. पाण्डेय, किंतु लेखन-क्षेत्र में ‘मनोज ज्वाला’ नाम प्रचलित।', '@reading-closeup'),
            $block('timeline', ['kicker' => 'जीवन-यात्रा', 'title' => 'From Palamu to the national press'], ['bg' => 'paper']),
            $block('imageText', ['image' => '@reading-secularitis', 'image_alt' => 'Manoj Jwala reading his novel', 'side' => 'left', 'kicker' => 'प्रकाशित कृतियां', 'title' => 'Published work', 'html' => '<ul><li>महात्मा की बेटी और सियासत (उपन्यास)</li><li>सफेद-आतंक: ह्यूम से माईनो तक</li><li>सेक्युलर्टाइटिस: गुजरात से दिल्ली तक (व्यंग्य-उपन्यास)</li><li>देवासुर संग्राम का आधुनिक सरंजाम</li><li>जंग जिंदगी की (कविता संग्रह)</li></ul><p>विभिन्न राष्ट्रीय मुद्दों पर सैकड़ों लेख प्रकाशित। ‘भारत पुनरुत्थान: एक दैवीय अभियान’ नामक पुस्तक प्रकाशनाधीन।</p>', 'buttons' => [$btn('See the books', '/books', 'navy', 'BookOpen')]], ['bg' => 'cream']),
            $block('faq', ['title' => 'Questions about his life and work', 'topic' => 'life'], ['bg' => 'paper']),
            $donateCta,
        ]],
        ['title' => 'Books & Online Bookshop', 'slug' => 'books', 'blocks' => [$header('Books', 'पुस्तकें', 'Satirical novels, essays and poetry. Order online or ask us about a title.', ''), $list('books', ['columns' => 4, 'limit' => 12]), $block('testimonials', ['kicker' => 'सम्मति', 'title' => 'What reviewers said', 'limit' => 6], ['bg' => 'cream']), $block('faq', ['title' => 'Questions about the books', 'topic' => 'books'], ['bg' => 'paper'])]],
        ['title' => 'Shop', 'slug' => 'shop', 'blocks' => [$header('Shop', 'पुस्तक-दुकान', 'Every book by Manoj Jwala, with its price and availability.'), $block('shop', ['limit' => 12, 'columns' => 3, 'spotlight' => true, 'book_id' => null, 'show_categories' => true, 'show_filters' => true, 'show_recent' => true, 'show_info' => true], ['bg' => 'paper']), $block('faq', ['title' => 'Ordering books', 'topic' => 'shop'], ['bg' => 'cream'])]],
        ['title' => 'Articles', 'slug' => 'articles', 'blocks' => [$header('Articles', 'लेख', 'Essays on history, politics and society, with the original newspaper pages.'), $list('articles', ['layout' => 'list', 'limit' => 10]), $block('faq', ['title' => 'Questions about the articles', 'topic' => 'articles'], ['bg' => 'cream'])]],
        ['title' => 'News & Media Coverage', 'slug' => 'news', 'blocks' => [$header('News & media', 'समाचार', 'Coverage in the press and news of public programmes.'), $list('news'), $block('faq', ['title' => 'Questions about news and media', 'topic' => 'news'], ['bg' => 'cream'])]],
        ['title' => 'Podcasts', 'slug' => 'podcasts', 'blocks' => [$header('Podcasts', 'पॉडकास्ट', 'Conversations and readings to listen to.'), $list('podcasts', ['layout' => 'list', 'empty_text' => 'The first episode will appear here. Leave your email below to hear about it.']), $block('newsletter', ['title' => 'Hear about the first episode', 'text' => 'One email when something new is published.'], ['bg' => 'cream'])]],
        ['title' => 'Videos', 'slug' => 'videos', 'blocks' => [$header('Videos', 'वीडियो', 'Lectures, discussions and readings.'), $list('videos', ['empty_text' => 'Videos will appear here as they are added. Until then, see photographs from recent events.', 'empty_label' => 'Open the photo gallery', 'empty_url' => '/gallery'])]],
        ['title' => 'Interviews', 'slug' => 'interviews', 'blocks' => [$header('Interviews', 'साक्षात्कार', 'In conversation, in print and on air.'), $list('interviews', ['empty_text' => 'Interviews will be collected here. To request one, please write to us.', 'empty_label' => 'Request an interview', 'empty_url' => '/contact'])]],
        ['title' => 'Photo Gallery', 'slug' => 'gallery', 'blocks' => [$header('Photo gallery', 'चित्र-दीर्घा', 'Portraits, programmes, community visits and work in print.'), $block('gallery', ['limit' => 60, 'show_filters' => true], ['bg' => 'paper']), $block('faq', ['title' => 'Questions about the pictures', 'topic' => 'gallery'], ['bg' => 'cream'])]],
        ['title' => 'Events', 'slug' => 'events', 'blocks' => [$header('Events', 'कार्यक्रम', 'Lectures and public programmes.', '@lecture-hall-address'), $list('events', ['layout' => 'feature', 'limit' => 8]), $block('faq', ['title' => 'Questions about events', 'topic' => 'events'], ['bg' => 'cream']), $block('cta', ['kicker' => 'आमंत्रण', 'title' => 'Invite Manoj Jwala to speak', 'text' => 'Tell us the date, city, venue and subject.', 'buttons' => [$btn('Send an invitation', '/contact', 'flame', 'Send')]], ['bg' => 'navy'])]],
        ['title' => 'Activities', 'slug' => 'activities', 'blocks' => [$header('Activities', 'गतिविधियां', 'Visits and community work.'), $list('activities', ['layout' => 'feature'])]],
        ['title' => 'Donate', 'slug' => 'donate', 'blocks' => [
            $header('Support this work', 'सहयोग', 'आपसे आर्थिक-नैतिक सहयोग अपेक्षित है।'),
            $block('donate', ['title' => 'Make a contribution', 'html' => $paragraphs[5], 'image' => '@reading-closeup', 'image_alt' => 'Manoj Jwala reading'], ['bg' => 'paper']),
            $block('faq', ['title' => 'Questions about giving', 'topic' => 'donate'], ['bg' => 'cream']),
        ]],
        ['title' => 'Contact', 'slug' => 'contact', 'blocks' => [$header('Contact', 'सम्पर्क', 'Questions, invitations, book orders and media requests.'), $block('contact', ['title' => 'Write to us', 'form_slug' => 'contact'], ['bg' => 'paper']), $block('faq', ['title' => 'Common questions', 'topic' => 'contact', 'more' => true], ['bg' => 'cream'])]],
        ['title' => 'Questions & answers', 'slug' => 'faqs', 'blocks' => [$header('Questions & answers', 'प्रश्न और उत्तर', 'Ordering books, reading articles, contributions and receipts.'), $block('faq', ['title' => '', 'topic' => '', 'layout' => 'center'], ['bg' => 'paper'])]],
        ['title' => 'Site map', 'slug' => 'sitemap', 'blocks' => [$header('Site map', 'सभी पृष्ठ'), $block('siteMap', ['kicker' => '', 'title' => ''], ['bg' => 'paper'])]],
        ...array_map(static fn(array $p) => ['title' => $p['title'], 'slug' => $p['slug'], 'blocks' => [$header($p['title'], $p['kicker']), $block('richText', ['html' => $p['html']], ['bg' => 'paper', 'width' => 'narrow'])]], require __DIR__ . '/policies.php'),
    ],
];

// The texts for search engines are long, so they stand in a file of their own.
$seo = require __DIR__ . '/seo.php';
foreach (['pages', 'books', 'articles', 'news', 'events', 'activities'] as $kind) foreach ($content[$kind] as $i => $row) if (isset($seo[$kind][$row['slug']])) $content[$kind][$i]['seo'] = $seo[$kind][$row['slug']];
$content['settings']['seo'] += $seo['settings'];
array_push($content['faqs'], ...$seo['faqs']);
foreach ($seo['captions'] as $name => $caption) $content['media'][$name]['caption'] = $caption;

return $content;

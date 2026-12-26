// 20 言語の文言。順番は KEYS と同じ
const KEYS = ['title', 'start', 'how', 'back', 'home', 'loading', 'sound', 'language',
  'h1', 'h2', 'h3', 'h4', 'pc', 'hint',
  'shield', 'chest', 'arm', 'miss', 'perfect', 'fence', 'pts',
  'w_perfect', 'w_shield', 'w_none', 'w_late', 'w_high', 'w_early', 'w_low', 'w_swayHigh', 'w_swayLow',
  'again', 'share', 'copied', 'shareText', 'error'];

const T = {
  ja: ['馬上槍試合', '出陣', '遊び方', '戻る', 'タイトルへ', '読み込み中', '音', '言語',
    '押している間、重い槍が下ります。離すと、少し余分に下がって止まります。', '一度下ろした槍は、上へ戻せません。', '馬の一歩ごとに、槍の先が跳ねます。早く下ろすほど腕が疲れ、揺れが大きくなります。', 'すれ違う瞬間に、槍の先を相手の盾へ合わせます。', 'マウスのボタンか、スペースキーを押します。', '長押しで槍を下ろす',
    '盾', '胸', '腕', '外れ', '見事！', '柵に当たった', '{n}点',
    '盾の真ん中をとらえた。', '盾をとらえた。', '槍を下ろしていない。', '遅すぎた。もっと早く下ろし始めよう。', '高すぎた。もう少し長く押そう。', '早すぎた。下ろし始めを遅らせよう。', '低すぎた。もう少し早く離そう。', '高さは合っていた。揺れで上へ外れた。', '高さは合っていた。揺れで下へ外れた。',
    'もう一本', 'シェア', 'コピーしました', '馬上槍試合で「{r}」{p}！ 槍は一度下ろしたら戻せない。', '読み込めませんでした。もう一度開いてください。'],
  en: ['Jousting: Knight Tournament', 'Ride out', 'How to play', 'Back', 'Title screen', 'Loading', 'Sound', 'Language',
    'Hold to lower your heavy lance. Let go and it sinks a little more, then stops.', 'Once lowered, the lance never goes back up.', 'The tip jumps with every stride. Lower it too soon and your arm tires, so it shakes more.', 'As you pass, have the tip on your opponent’s shield.', 'Hold the mouse button or the space bar.', 'Hold to lower the lance',
    'Shield', 'Chest', 'Arm', 'Miss', 'Splendid!', 'Hit the barrier', '{n} pts',
    'Dead centre of the shield.', 'You struck the shield.', 'You never lowered the lance.', 'Too late. Start lowering sooner.', 'Too high. Hold a little longer.', 'Too early. Wait before you start lowering.', 'Too low. Let go a little sooner.', 'Good height, but the stride threw it high.', 'Good height, but the stride threw it low.',
    'Ride again', 'Share', 'Copied', 'Jousting: “{r}” {p}! Lower your lance. No going back.', 'Could not load. Please open the page again.'],
  es: ['Justas medievales', 'A la carga', 'Cómo jugar', 'Volver', 'Inicio', 'Cargando', 'Sonido', 'Idioma',
    'Mantén pulsado para bajar la pesada lanza. Al soltar, baja un poco más y se detiene.', 'Una vez bajada, la lanza no vuelve a subir.', 'La punta salta con cada zancada. Si la bajas pronto, el brazo se cansa y tiembla más.', 'Al cruzaros, pon la punta sobre el escudo rival.', 'Mantén pulsado el botón del ratón o la barra espaciadora.', 'Mantén pulsado para bajar la lanza',
    'Escudo', 'Pecho', 'Brazo', 'Fallo', '¡Magnífico!', 'Golpe en la valla', '{n} pts',
    'En pleno centro del escudo.', 'Has dado en el escudo.', 'No bajaste la lanza.', 'Demasiado tarde. Empieza a bajarla antes.', 'Demasiado alta. Mantén un poco más.', 'Demasiado pronto. Espera antes de bajarla.', 'Demasiado baja. Suelta un poco antes.', 'Buena altura, pero la zancada la subió.', 'Buena altura, pero la zancada la bajó.',
    'Otra vez', 'Compartir', 'Copiado', 'Justas medievales: «{r}» {p}. Baja la lanza. No hay vuelta atrás.', 'No se pudo cargar. Vuelve a abrir la página.'],
  pt: ['Justa medieval', 'Ao ataque', 'Como jogar', 'Voltar', 'Início', 'Carregando', 'Som', 'Idioma',
    'Segure para baixar a lança pesada. Ao soltar, ela desce mais um pouco e para.', 'Depois de baixada, a lança não sobe mais.', 'A ponta salta a cada passada. Se baixar cedo demais, o braço cansa e ela treme mais.', 'Ao cruzar com o rival, deixe a ponta no escudo dele.', 'Segure o botão do mouse ou a barra de espaço.', 'Segure para baixar a lança',
    'Escudo', 'Peito', 'Braço', 'Errou', 'Magnífico!', 'Bateu na cerca', '{n} pts',
    'Bem no centro do escudo.', 'Você acertou o escudo.', 'Você não baixou a lança.', 'Tarde demais. Comece a baixar antes.', 'Alta demais. Segure um pouco mais.', 'Cedo demais. Espere para começar a baixar.', 'Baixa demais. Solte um pouco antes.', 'Altura certa, mas a passada jogou a ponta para cima.', 'Altura certa, mas a passada jogou a ponta para baixo.',
    'De novo', 'Compartilhar', 'Copiado', 'Justa medieval: “{r}” {p}! Baixe a lança. Não tem volta.', 'Não foi possível carregar. Abra a página de novo.'],
  de: ['Ritterturnier: Lanzenstechen', 'Losreiten', 'Spielanleitung', 'Zurück', 'Startseite', 'Wird geladen', 'Ton', 'Sprache',
    'Halte gedrückt, um die schwere Lanze zu senken. Beim Loslassen sinkt sie noch etwas und bleibt dann stehen.', 'Einmal gesenkt, geht die Lanze nicht mehr nach oben.', 'Die Spitze springt bei jedem Galoppsprung. Senkst du zu früh, ermüdet der Arm und sie schwankt stärker.', 'Im Vorbeireiten muss die Spitze auf dem Schild des Gegners liegen.', 'Halte die Maustaste oder die Leertaste gedrückt.', 'Halten, um die Lanze zu senken',
    'Schild', 'Brust', 'Arm', 'Verfehlt', 'Prächtig!', 'Schranke getroffen', '{n} Pkt.',
    'Genau in die Mitte des Schilds.', 'Du hast den Schild getroffen.', 'Du hast die Lanze nicht gesenkt.', 'Zu spät. Senke sie früher.', 'Zu hoch. Halte etwas länger.', 'Zu früh. Warte mit dem Senken.', 'Zu tief. Lass etwas früher los.', 'Höhe stimmte, aber der Galopp riss sie nach oben.', 'Höhe stimmte, aber der Galopp riss sie nach unten.',
    'Noch einmal', 'Teilen', 'Kopiert', 'Lanzenstechen: „{r}“ {p}! Lanze senken. Kein Zurück.', 'Laden fehlgeschlagen. Bitte öffne die Seite erneut.'],
  fr: ['Joute médiévale', 'En lice', 'Comment jouer', 'Retour', 'Accueil', 'Chargement', 'Son', 'Langue',
    'Maintenez appuyé pour abaisser la lourde lance. Relâchez : elle descend encore un peu, puis s’arrête.', 'Une fois abaissée, la lance ne remonte plus.', 'La pointe saute à chaque foulée. Abaissée trop tôt, elle fatigue le bras et tremble davantage.', 'Au moment du croisement, placez la pointe sur l’écu adverse.', 'Maintenez le bouton de la souris ou la barre d’espace.', 'Maintenez pour abaisser la lance',
    'Écu', 'Poitrine', 'Bras', 'Manqué', 'Magnifique !', 'Barrière touchée', '{n} pts',
    'En plein centre de l’écu.', 'Vous avez touché l’écu.', 'Vous n’avez pas abaissé la lance.', 'Trop tard. Commencez plus tôt.', 'Trop haut. Maintenez un peu plus.', 'Trop tôt. Attendez avant d’abaisser.', 'Trop bas. Relâchez un peu plus tôt.', 'Bonne hauteur, mais la foulée l’a fait monter.', 'Bonne hauteur, mais la foulée l’a fait descendre.',
    'Rejouer', 'Partager', 'Copié', 'Joute médiévale : « {r} » {p} ! Abaissez la lance. Pas de retour en arrière.', 'Chargement impossible. Rouvrez la page.'],
  it: ['Giostra medievale', 'In sella', 'Come si gioca', 'Indietro', 'Inizio', 'Caricamento', 'Audio', 'Lingua',
    'Tieni premuto per abbassare la pesante lancia. Quando lasci, scende ancora un po’ e si ferma.', 'Una volta abbassata, la lancia non risale più.', 'La punta salta a ogni falcata. Se la abbassi presto, il braccio si stanca e trema di più.', 'Nell’incrocio, porta la punta sullo scudo avversario.', 'Tieni premuto il pulsante del mouse o la barra spaziatrice.', 'Tieni premuto per abbassare la lancia',
    'Scudo', 'Petto', 'Braccio', 'Mancato', 'Magnifico!', 'Colpita la barriera', '{n} pt',
    'Al centro esatto dello scudo.', 'Hai colpito lo scudo.', 'Non hai abbassato la lancia.', 'Troppo tardi. Inizia prima.', 'Troppo alta. Tieni premuto un po’ di più.', 'Troppo presto. Aspetta prima di abbassarla.', 'Troppo bassa. Lascia un po’ prima.', 'Altezza giusta, ma la falcata l’ha alzata.', 'Altezza giusta, ma la falcata l’ha abbassata.',
    'Ancora', 'Condividi', 'Copiato', 'Giostra medievale: «{r}» {p}! Abbassa la lancia. Non si torna indietro.', 'Caricamento non riuscito. Riapri la pagina.'],
  ko: ['마상 창 시합', '출전', '게임 방법', '뒤로', '처음으로', '불러오는 중', '소리', '언어',
    '누르고 있는 동안 무거운 창이 내려갑니다. 손을 떼면 조금 더 내려간 뒤 멈춥니다.', '한번 내린 창은 다시 올릴 수 없습니다.', '말이 한 걸음 뛸 때마다 창끝이 튑니다. 일찍 내릴수록 팔이 지쳐 더 크게 흔들립니다.', '스쳐 지나는 순간, 창끝을 상대의 방패에 맞추세요.', '마우스 버튼이나 스페이스 키를 누르세요.', '길게 눌러 창 내리기',
    '방패', '가슴', '팔', '빗나감', '훌륭하다!', '울타리에 맞음', '{n}점',
    '방패 한가운데를 맞혔습니다.', '방패를 맞혔습니다.', '창을 내리지 않았습니다.', '너무 늦었어요. 더 일찍 내리기 시작하세요.', '너무 높았어요. 조금 더 오래 누르세요.', '너무 일렀어요. 조금 기다렸다가 내리세요.', '너무 낮았어요. 조금 더 일찍 손을 떼세요.', '높이는 맞았지만 흔들려 위로 빗나갔어요.', '높이는 맞았지만 흔들려 아래로 빗나갔어요.',
    '한 판 더', '공유', '복사했습니다', '마상 창 시합에서 “{r}” {p}! 한번 내린 창은 되돌릴 수 없다.', '불러오지 못했습니다. 페이지를 다시 열어 주세요.'],
  'zh-TW': ['騎士長槍比武', '出戰', '玩法', '返回', '回首頁', '載入中', '聲音', '語言',
    '按住時，沉重的長槍會緩緩放下。放開後會再下沉一點才停住。', '長槍一旦放下，就無法再抬起。', '馬每跨一步，槍尖就會跳動。越早放下，手臂越累，晃動越大。', '交錯的瞬間，讓槍尖對準對手的盾牌。', '按住滑鼠按鍵或空白鍵。', '長按放下長槍',
    '盾牌', '胸口', '手臂', '落空', '精彩！', '撞到柵欄', '{n} 分',
    '正中盾牌中心。', '擊中盾牌。', '你沒有放下長槍。', '太晚了。早一點開始放下。', '太高了。再多按一下。', '太早了。晚一點再開始放下。', '太低了。早一點放開。', '高度正確，但晃動讓槍尖偏高了。', '高度正確，但晃動讓槍尖偏低了。',
    '再來一回', '分享', '已複製', '騎士長槍比武：「{r}」{p}！長槍一旦放下，就無法回頭。', '無法載入，請重新開啟頁面。'],
  id: ['Duel Tombak Ksatria Berkuda', 'Maju', 'Cara bermain', 'Kembali', 'Halaman awal', 'Memuat', 'Suara', 'Bahasa',
    'Tahan untuk menurunkan tombak yang berat. Saat dilepas, tombak turun sedikit lagi lalu berhenti.', 'Setelah turun, tombak tidak bisa naik lagi.', 'Ujungnya melonjak di setiap langkah kuda. Jika diturunkan terlalu awal, lengan lelah dan guncangan membesar.', 'Saat berpapasan, arahkan ujung tombak ke perisai lawan.', 'Tahan tombol mouse atau tombol spasi.', 'Tahan untuk menurunkan tombak',
    'Perisai', 'Dada', 'Lengan', 'Meleset', 'Luar biasa!', 'Kena pagar', '{n} poin',
    'Tepat di tengah perisai.', 'Kamu mengenai perisai.', 'Kamu tidak menurunkan tombak.', 'Terlambat. Mulai turunkan lebih awal.', 'Terlalu tinggi. Tahan sedikit lebih lama.', 'Terlalu awal. Tunggu sebelum menurunkan.', 'Terlalu rendah. Lepaskan sedikit lebih awal.', 'Tingginya pas, tetapi guncangan membuatnya naik.', 'Tingginya pas, tetapi guncangan membuatnya turun.',
    'Sekali lagi', 'Bagikan', 'Tersalin', 'Duel Tombak Ksatria: “{r}” {p}! Tombak yang turun tak bisa naik lagi.', 'Gagal memuat. Buka kembali halaman ini.'],
  ru: ['Рыцарский турнир на копьях', 'В бой', 'Как играть', 'Назад', 'На главную', 'Загрузка', 'Звук', 'Язык',
    'Удерживайте, чтобы опускать тяжёлое копьё. Отпустите — оно опустится ещё чуть-чуть и остановится.', 'Опущенное копьё уже не поднять.', 'Остриё подпрыгивает на каждом скачке. Опустите слишком рано — рука устанет, и копьё закачается сильнее.', 'В момент встречи остриё должно попасть в щит соперника.', 'Удерживайте кнопку мыши или пробел.', 'Удерживайте, чтобы опустить копьё',
    'Щит', 'Грудь', 'Рука', 'Промах', 'Великолепно!', 'Удар о барьер', 'Очки: {n}',
    'Точно в центр щита.', 'Вы попали в щит.', 'Вы не опустили копьё.', 'Слишком поздно. Начните опускать раньше.', 'Слишком высоко. Удерживайте чуть дольше.', 'Слишком рано. Подождите, прежде чем опускать.', 'Слишком низко. Отпустите чуть раньше.', 'Высота верная, но копьё качнуло вверх.', 'Высота верная, но копьё качнуло вниз.',
    'Ещё раз', 'Поделиться', 'Скопировано', 'Рыцарский турнир: «{r}» {p}! Опущенное копьё не поднять.', 'Не удалось загрузить. Откройте страницу ещё раз.'],
  vi: ['Hiệp Sĩ Đấu Thương', 'Xuất trận', 'Cách chơi', 'Quay lại', 'Màn hình chính', 'Đang tải', 'Âm thanh', 'Ngôn ngữ',
    'Nhấn giữ để hạ cây thương nặng. Khi thả ra, thương hạ thêm một chút rồi dừng.', 'Đã hạ xuống thì không thể nâng thương lên lại.', 'Mũi thương nảy theo từng bước ngựa. Hạ càng sớm, tay càng mỏi và thương càng rung mạnh.', 'Khi lướt qua nhau, hãy để mũi thương chạm khiên đối thủ.', 'Nhấn giữ nút chuột hoặc phím cách.', 'Nhấn giữ để hạ thương',
    'Khiên', 'Ngực', 'Tay', 'Trượt', 'Tuyệt vời!', 'Trúng hàng rào', '{n} điểm',
    'Trúng ngay giữa khiên.', 'Bạn đã đâm trúng khiên.', 'Bạn chưa hạ thương.', 'Quá muộn. Hãy hạ sớm hơn.', 'Quá cao. Hãy giữ lâu hơn một chút.', 'Quá sớm. Hãy đợi rồi mới hạ.', 'Quá thấp. Hãy thả sớm hơn một chút.', 'Đúng độ cao, nhưng cú nảy đẩy thương lên.', 'Đúng độ cao, nhưng cú nảy kéo thương xuống.',
    'Đấu lại', 'Chia sẻ', 'Đã sao chép', 'Hiệp Sĩ Đấu Thương: “{r}” {p}! Đã hạ thương thì không thể quay lại.', 'Không tải được. Vui lòng mở lại trang.'],
  tr: ['Şövalye Mızrak Turnuvası', 'Meydana çık', 'Nasıl oynanır', 'Geri', 'Ana ekran', 'Yükleniyor', 'Ses', 'Dil',
    'Ağır mızrağı indirmek için basılı tut. Bırakınca biraz daha iner ve durur.', 'İndirilen mızrak bir daha kalkmaz.', 'Mızrağın ucu atın her adımında sıçrar. Erken indirirsen kolun yorulur, daha çok sallanır.', 'Karşılaşma anında mızrağın ucunu rakibin kalkanına getir.', 'Fare düğmesini veya boşluk tuşunu basılı tut.', 'Mızrağı indirmek için basılı tut',
    'Kalkan', 'Göğüs', 'Kol', 'Iska', 'Muhteşem!', 'Çite çarptı', '{n} puan',
    'Kalkanın tam ortası.', 'Kalkanı vurdun.', 'Mızrağı hiç indirmedin.', 'Çok geç. İndirmeye daha erken başla.', 'Çok yüksek. Biraz daha uzun bas.', 'Çok erken. İndirmeden önce bekle.', 'Çok alçak. Biraz daha erken bırak.', 'Yükseklik doğruydu ama sarsıntı yukarı kaydırdı.', 'Yükseklik doğruydu ama sarsıntı aşağı kaydırdı.',
    'Bir daha', 'Paylaş', 'Kopyalandı', 'Şövalye Mızrak Turnuvası: “{r}” {p}! Mızrağı indir. Geri dönüş yok.', 'Yüklenemedi. Lütfen sayfayı yeniden aç.'],
  th: ['ศึกอัศวินประลองทวน', 'ออกศึก', 'วิธีเล่น', 'กลับ', 'หน้าแรก', 'กำลังโหลด', 'เสียง', 'ภาษา',
    'กดค้างไว้เพื่อลดทวนอันหนักลง เมื่อปล่อย ทวนจะลงต่ออีกเล็กน้อยแล้วหยุด', 'ลดทวนลงแล้วจะยกกลับขึ้นไม่ได้', 'ปลายทวนกระเด้งทุกก้าวของม้า ยิ่งลดเร็วเกินไป แขนยิ่งล้าและทวนยิ่งแกว่ง', 'จังหวะที่สวนกัน ให้ปลายทวนตรงกับโล่ของคู่ต่อสู้', 'กดปุ่มเมาส์หรือแป้นเว้นวรรคค้างไว้', 'กดค้างเพื่อลดทวน',
    'โล่', 'อก', 'แขน', 'พลาด', 'ยอดเยี่ยม!', 'ชนรั้ว', '{n} คะแนน',
    'เข้ากลางโล่พอดี', 'แทงโดนโล่', 'คุณไม่ได้ลดทวนลง', 'ช้าเกินไป เริ่มลดทวนให้เร็วขึ้น', 'สูงเกินไป กดค้างให้นานขึ้นอีกนิด', 'เร็วเกินไป รออีกหน่อยค่อยเริ่มลด', 'ต่ำเกินไป ปล่อยให้เร็วขึ้นอีกนิด', 'ความสูงพอดีแล้ว แต่แรงกระเด้งทำให้สูงไป', 'ความสูงพอดีแล้ว แต่แรงกระเด้งทำให้ต่ำไป',
    'อีกรอบ', 'แชร์', 'คัดลอกแล้ว', 'ศึกอัศวินประลองทวน: “{r}” {p}! ลดทวนแล้วไม่มีทางย้อนกลับ', 'โหลดไม่สำเร็จ โปรดเปิดหน้านี้อีกครั้ง'],
  ar: ['مبارزة الفرسان بالرماح', 'إلى الميدان', 'طريقة اللعب', 'رجوع', 'الشاشة الرئيسية', 'جارٍ التحميل', 'الصوت', 'اللغة',
    'اضغط مطولًا لخفض الرمح الثقيل. عند الإفلات ينخفض قليلًا بعد ثم يتوقف.', 'إذا انخفض الرمح فلن يرتفع من جديد.', 'يقفز رأس الرمح مع كل خطوة للحصان. إن خفضته مبكرًا تعبت ذراعك وزاد اهتزازه.', 'لحظة التقابل، اجعل رأس الرمح على ترس خصمك.', 'اضغط مطولًا على زر الفأرة أو مفتاح المسافة.', 'اضغط مطولًا لخفض الرمح',
    'الترس', 'الصدر', 'الذراع', 'لم تُصب', 'رائع!', 'أصبت الحاجز', 'النقاط: {n}',
    'في قلب الترس تمامًا.', 'أصبت الترس.', 'لم تخفض الرمح.', 'متأخر جدًا. ابدأ الخفض أبكر.', 'مرتفع جدًا. اضغط مدة أطول قليلًا.', 'مبكر جدًا. انتظر قبل أن تبدأ الخفض.', 'منخفض جدًا. أفلت أبكر قليلًا.', 'الارتفاع صحيح، لكن الاهتزاز رفع الرمح.', 'الارتفاع صحيح، لكن الاهتزاز خفض الرمح.',
    'مرة أخرى', 'مشاركة', 'تم النسخ', 'مبارزة الفرسان بالرماح: «{r}» {p}! إذا خفضت الرمح فلا رجعة.', 'تعذّر التحميل. افتح الصفحة مرة أخرى.'],
  hi: ['घुड़सवार योद्धाओं का भाला मुकाबला', 'मैदान में उतरें', 'कैसे खेलें', 'वापस', 'मुख्य स्क्रीन', 'लोड हो रहा है', 'आवाज़', 'भाषा',
    'भारी भाला नीचे करने के लिए दबाए रखें। छोड़ने पर वह थोड़ा और झुककर रुक जाता है।', 'एक बार नीचे हुआ भाला फिर ऊपर नहीं जाता।', 'घोड़े के हर कदम पर भाले की नोक उछलती है। जल्दी नीचे करेंगे तो बाँह थकेगी और भाला ज़्यादा हिलेगा।', 'आमने-सामने आते ही नोक को विरोधी की ढाल पर रखें।', 'माउस का बटन या स्पेस बार दबाए रखें।', 'भाला झुकाने के लिए दबाए रखें',
    'ढाल', 'सीना', 'बाँह', 'चूक गए', 'शानदार!', 'बाड़ से टकराया', '{n} अंक',
    'ढाल के ठीक बीच में।', 'वार ढाल पर लगा।', 'आपने भाला नीचे ही नहीं किया।', 'बहुत देर हुई। पहले से झुकाना शुरू करें।', 'बहुत ऊँचा रहा। थोड़ा और देर दबाएँ।', 'बहुत जल्दी हुई। झुकाने से पहले थोड़ा रुकें।', 'बहुत नीचा रहा। थोड़ा पहले छोड़ें।', 'ऊँचाई सही थी, पर झटके से भाला ऊपर चला गया।', 'ऊँचाई सही थी, पर झटके से भाला नीचे चला गया।',
    'एक बार और', 'शेयर करें', 'कॉपी हो गया', 'भाला मुकाबला: “{r}” {p}! एक बार झुका भाला फिर नहीं उठता।', 'लोड नहीं हो सका। पेज फिर से खोलें।'],
  bn: ['অশ্বারোহী নাইটদের বর্শার লড়াই', 'ময়দানে নামুন', 'কীভাবে খেলবেন', 'ফিরে যান', 'মূল পর্দা', 'লোড হচ্ছে', 'শব্দ', 'ভাষা',
    'ভারী বর্শা নামাতে চেপে ধরে রাখুন। ছেড়ে দিলে আরেকটু নেমে থেমে যায়।', 'একবার নামালে বর্শা আর ওপরে ওঠে না।', 'ঘোড়ার প্রতি পদক্ষেপে বর্শার ডগা লাফায়। আগে নামালে হাত ক্লান্ত হয়, দুলুনি বাড়ে।', 'মুখোমুখি হওয়ার মুহূর্তে ডগা রাখুন প্রতিপক্ষের ঢালে।', 'মাউসের বোতাম বা স্পেস বার চেপে ধরে রাখুন।', 'বর্শা নামাতে চেপে ধরুন',
    'ঢাল', 'বুক', 'বাহু', 'লাগেনি', 'চমৎকার!', 'বেড়ায় লেগেছে', '{n} পয়েন্ট',
    'ঢালের ঠিক মাঝখানে।', 'ঢালে আঘাত লেগেছে।', 'আপনি বর্শা নামাননি।', 'খুব দেরি হয়েছে। আরও আগে নামানো শুরু করুন।', 'খুব উঁচু ছিল। আরেকটু বেশি চেপে রাখুন।', 'খুব তাড়াতাড়ি হয়েছে। নামানোর আগে অপেক্ষা করুন।', 'খুব নিচু ছিল। আরেকটু আগে ছাড়ুন।', 'উচ্চতা ঠিক ছিল, কিন্তু দুলুনিতে ওপরে সরে গেছে।', 'উচ্চতা ঠিক ছিল, কিন্তু দুলুনিতে নিচে সরে গেছে।',
    'আরেকবার', 'শেয়ার করুন', 'কপি হয়েছে', 'নাইটদের বর্শার লড়াই: “{r}” {p}! একবার নামালে বর্শা আর ওঠে না।', 'লোড করা যায়নি। পাতাটি আবার খুলুন।'],
  ur: ['شہسواروں کا نیزہ مقابلہ', 'میدان میں اتریں', 'کھیلنے کا طریقہ', 'واپس', 'مرکزی اسکرین', 'لوڈ ہو رہا ہے', 'آواز', 'زبان',
    'بھاری نیزہ نیچے کرنے کے لیے دبائے رکھیں۔ چھوڑنے پر وہ تھوڑا اور جھک کر رک جاتا ہے۔', 'ایک بار نیچے ہوا نیزہ دوبارہ اوپر نہیں جاتا۔', 'گھوڑے کے ہر قدم پر نیزے کی نوک اچھلتی ہے۔ جلدی جھکائیں گے تو بازو تھکے گا اور نیزہ زیادہ ہلے گا۔', 'آمنے سامنے آتے ہی نوک کو حریف کی ڈھال پر رکھیں۔', 'ماؤس کا بٹن یا اسپیس بار دبائے رکھیں۔', 'نیزہ جھکانے کے لیے دبائے رکھیں',
    'ڈھال', 'سینہ', 'بازو', 'نشانہ چوکا', 'شاندار!', 'باڑ سے ٹکرایا', '{n} پوائنٹس',
    'ڈھال کے عین بیچ میں۔', 'وار ڈھال پر لگا۔', 'آپ نے نیزہ نیچے ہی نہیں کیا۔', 'بہت دیر ہوئی۔ پہلے جھکانا شروع کریں۔', 'بہت اونچا رہا۔ تھوڑی دیر اور دبائیں۔', 'بہت جلدی ہوئی۔ جھکانے سے پہلے رکیں۔', 'بہت نیچا رہا۔ تھوڑا پہلے چھوڑیں۔', 'اونچائی ٹھیک تھی، مگر جھٹکے سے نیزہ اوپر چلا گیا۔', 'اونچائی ٹھیک تھی، مگر جھٹکے سے نیزہ نیچے چلا گیا۔',
    'ایک بار پھر', 'شیئر کریں', 'کاپی ہو گیا', 'شہسواروں کا نیزہ مقابلہ: ”{r}“ {p}! ایک بار جھکا نیزہ پھر نہیں اٹھتا۔', 'لوڈ نہیں ہو سکا۔ صفحہ دوبارہ کھولیں۔'],
  sw: ['Pambano la Mikuki la Wapanda Farasi', 'Ingia uwanjani', 'Jinsi ya kucheza', 'Rudi', 'Mwanzo', 'Inapakia', 'Sauti', 'Lugha',
    'Shikilia ili kushusha mkuki mzito. Ukiachia, unashuka kidogo zaidi kisha unasimama.', 'Mkuki ukishashuka, haupandi tena.', 'Ncha inaruka kwa kila hatua ya farasi. Ukiushusha mapema, mkono unachoka na mkuki unatikisika zaidi.', 'Mnapopishana, elekeza ncha kwenye ngao ya mpinzani.', 'Shikilia kitufe cha kipanya au kitufe cha nafasi.', 'Shikilia ili kushusha mkuki',
    'Ngao', 'Kifua', 'Mkono', 'Umekosa', 'Safi sana!', 'Umegonga uzio', 'Pointi {n}',
    'Katikati kabisa ya ngao.', 'Umepiga ngao.', 'Hukushusha mkuki.', 'Umechelewa. Anza kushusha mapema zaidi.', 'Juu mno. Shikilia kwa muda zaidi kidogo.', 'Mapema mno. Subiri kabla ya kushusha.', 'Chini mno. Achia mapema kidogo.', 'Kimo kilikuwa sawa, lakini mtikisiko uliupeleka juu.', 'Kimo kilikuwa sawa, lakini mtikisiko uliupeleka chini.',
    'Tena', 'Shiriki', 'Imenakiliwa', 'Pambano la Mikuki: “{r}” {p}! Mkuki ukishuka, haupandi tena.', 'Imeshindwa kupakia. Fungua ukurasa tena.'],
  ta: ['குதிரை வீரர்களின் ஈட்டிப் போட்டி', 'களம் இறங்கு', 'விளையாடும் முறை', 'பின் செல்', 'முகப்பு', 'ஏற்றுகிறது', 'ஒலி', 'மொழி',
    'கனமான ஈட்டியை இறக்க அழுத்திப் பிடிக்கவும். விட்டதும் இன்னும் சற்று இறங்கி நிற்கும்.', 'இறக்கிய ஈட்டி மீண்டும் மேலே போகாது.', 'குதிரையின் ஒவ்வொரு அடியிலும் ஈட்டி முனை துள்ளும். சீக்கிரம் இறக்கினால் கை சோர்ந்து ஆட்டம் அதிகமாகும்.', 'கடக்கும் நொடியில் முனையை எதிராளியின் கேடயத்தில் வைக்கவும்.', 'மவுஸ் பொத்தானை அல்லது ஸ்பேஸ் விசையை அழுத்திப் பிடிக்கவும்.', 'ஈட்டியை இறக்க அழுத்திப் பிடிக்கவும்',
    'கேடயம்', 'மார்பு', 'கை', 'தவறியது', 'அபாரம்!', 'வேலியில் பட்டது', '{n} புள்ளிகள்',
    'கேடயத்தின் நடுவில் பட்டது.', 'கேடயத்தில் பட்டது.', 'நீங்கள் ஈட்டியை இறக்கவில்லை.', 'மிகவும் தாமதம். முன்பே இறக்கத் தொடங்குங்கள்.', 'மிக உயரம். இன்னும் சற்று நேரம் அழுத்துங்கள்.', 'மிகவும் சீக்கிரம். சற்று காத்திருந்து இறக்குங்கள்.', 'மிகத் தாழ்வு. சற்று முன்பே விடுங்கள்.', 'உயரம் சரி, ஆனால் ஆட்டத்தால் மேலே விலகியது.', 'உயரம் சரி, ஆனால் ஆட்டத்தால் கீழே விலகியது.',
    'மீண்டும்', 'பகிர்', 'நகலெடுக்கப்பட்டது', 'ஈட்டிப் போட்டி: “{r}” {p}! இறக்கிய ஈட்டி மீண்டும் எழாது.', 'ஏற்ற முடியவில்லை. பக்கத்தை மீண்டும் திறக்கவும்.'],
};

export const LANGS = [['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'],
  ['fr', 'Français'], ['it', 'Italiano'], ['ko', '한국어'], ['zh-TW', '繁體中文'], ['id', 'Bahasa Indonesia'],
  ['ru', 'Русский'], ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['ar', 'العربية'],
  ['hi', 'हिन्दी'], ['bn', 'বাংলা'], ['ur', 'اردو'], ['sw', 'Kiswahili'], ['ta', 'தமிழ்']];

// 3本勝負で増えた文言
const MORE_KEYS = ['h5', 'you', 'squire', 'baron', 'red', 'bout', 'next', 'win', 'lose', 'tie', 'nextFoe', 'rematch', 'champ', 'restart', 'won', 'lost'];
const MORE = {
  ja: ["3本勝負。合計点が高いほうの勝ちです。同点なら、もう一本。", "あなた", "見習い騎士", "太っちょ男爵", "赤い羽根の騎士", "{n}本目", "次の一本", "勝ち！", "負け", "同点。もう一本！", "次の相手へ", "もう一度挑む", "3人に勝った！", "最初から挑む", "で勝ち", "で負け"],
  en: ["Three passes. The higher total wins. If it’s level, ride once more.", "You", "The Squire", "The Stout Baron", "The Red Plume", "Pass {n}", "Next pass", "You win!", "You lose", "Level. One more pass!", "Next opponent", "Try again", "All three beaten!", "Start over", "win", "loss"],
  es: ["Tres pasadas. Gana quien sume más. Si hay empate, una más.", "Tú", "El escudero", "El barón rechoncho", "El caballero de la pluma roja", "Pasada {n}", "Siguiente pasada", "¡Has ganado!", "Has perdido", "Empate. ¡Una más!", "Siguiente rival", "Intentar de nuevo", "¡Has vencido a los tres!", "Empezar de nuevo", "victoria", "derrota"],
  pt: ["Três passagens. Vence quem somar mais. Se empatar, mais uma.", "Você", "O escudeiro", "O barão rechonchudo", "O cavaleiro da pluma vermelha", "Passagem {n}", "Próxima passagem", "Você venceu!", "Você perdeu", "Empate. Mais uma!", "Próximo rival", "Tentar de novo", "Você venceu os três!", "Recomeçar", "vitória", "derrota"],
  de: ["Drei Durchgänge. Die höhere Summe gewinnt. Bei Gleichstand folgt noch einer.", "Du", "Der Knappe", "Der beleibte Baron", "Der Ritter mit der roten Feder", "{n}. Durchgang", "Nächster Durchgang", "Gewonnen!", "Verloren", "Gleichstand. Noch einer!", "Nächster Gegner", "Noch mal versuchen", "Alle drei besiegt!", "Von vorn beginnen", "gewonnen", "verloren"],
  fr: ["Trois passes. Le meilleur total gagne. En cas d’égalité, une passe de plus.", "Vous", "L’écuyer", "Le gros baron", "Le chevalier à la plume rouge", "Passe {n}", "Passe suivante", "Gagné !", "Perdu", "Égalité. Encore une passe !", "Adversaire suivant", "Réessayer", "Les trois sont battus !", "Recommencer", "gagné", "perdu"],
  it: ["Tre passaggi. Vince il totale più alto. In parità, se ne corre un altro.", "Tu", "Lo scudiero", "Il barone grassoccio", "Il cavaliere dalla piuma rossa", "Passaggio {n}", "Prossimo passaggio", "Hai vinto!", "Hai perso", "Parità. Ancora uno!", "Prossimo rivale", "Riprova", "Li hai battuti tutti e tre!", "Ricomincia", "vittoria", "sconfitta"],
  ko: ["세 판 승부입니다. 합계 점수가 높은 쪽이 이깁니다. 동점이면 한 판 더 합니다.", "나", "견습 기사", "뚱뚱한 남작", "붉은 깃털의 기사", "{n}번째 판", "다음 판", "승리!", "패배", "동점. 한 판 더!", "다음 상대", "다시 도전", "세 명을 모두 이겼다!", "처음부터 도전", "승리", "패배"],
  'zh-TW': ["三回合決勝負，總分高者獲勝。平手就再比一回合。", "你", "見習騎士", "胖男爵", "紅羽騎士", "第 {n} 回合", "下一回合", "獲勝！", "落敗", "平手，再來一回合！", "下一位對手", "再次挑戰", "三人全數擊敗！", "從頭挑戰", "獲勝", "落敗"],
  id: ["Tiga putaran. Total tertinggi menang. Jika seri, satu putaran lagi.", "Kamu", "Ksatria Magang", "Baron Gendut", "Ksatria Bulu Merah", "Putaran {n}", "Putaran berikutnya", "Kamu menang!", "Kamu kalah", "Seri. Satu putaran lagi!", "Lawan berikutnya", "Coba lagi", "Ketiganya kalah!", "Mulai dari awal", "menang", "kalah"],
  ru: ["Три заезда. Побеждает тот, у кого больше очков. При ничьей — ещё один заезд.", "Вы", "Оруженосец", "Толстый барон", "Рыцарь с красным пером", "Заезд {n}", "Следующий заезд", "Победа!", "Поражение", "Ничья. Ещё один заезд!", "Следующий соперник", "Попробовать снова", "Все трое побеждены!", "Начать сначала", "победа", "поражение"],
  vi: ["Đấu ba lượt. Ai có tổng điểm cao hơn thì thắng. Nếu hòa, đấu thêm một lượt.", "Bạn", "Hiệp sĩ tập sự", "Nam tước béo", "Hiệp sĩ lông vũ đỏ", "Lượt {n}", "Lượt tiếp theo", "Bạn thắng!", "Bạn thua", "Hòa. Thêm một lượt!", "Đối thủ tiếp theo", "Thử lại", "Đã thắng cả ba!", "Đấu lại từ đầu", "thắng", "thua"],
  tr: ["Üç geçiş yapılır. Toplamı yüksek olan kazanır. Eşitlikte bir geçiş daha.", "Sen", "Çırak şövalye", "Şişman baron", "Kızıl tüylü şövalye", "{n}. geçiş", "Sonraki geçiş", "Kazandın!", "Kaybettin", "Berabere. Bir geçiş daha!", "Sonraki rakip", "Yeniden dene", "Üçünü de yendin!", "Baştan başla", "galibiyet", "yenilgi"],
  th: ["แข่งสามรอบ ใครคะแนนรวมสูงกว่าชนะ ถ้าเสมอ แข่งเพิ่มอีกรอบ", "คุณ", "อัศวินฝึกหัด", "บารอนร่างท้วม", "อัศวินขนนกแดง", "รอบที่ {n}", "รอบต่อไป", "คุณชนะ!", "คุณแพ้", "เสมอ อีกหนึ่งรอบ!", "คู่ต่อสู้คนต่อไป", "ลองอีกครั้ง", "ชนะครบทั้งสามคน!", "เริ่มใหม่ตั้งแต่ต้น", "ชนะ", "แพ้"],
  ar: ["ثلاث جولات، والفائز صاحب المجموع الأعلى. عند التعادل تُقام جولة أخرى.", "أنت", "الفارس المتدرّب", "البارون البدين", "فارس الريشة الحمراء", "الجولة {n}", "الجولة التالية", "فزت!", "خسرت", "تعادل. جولة أخرى!", "الخصم التالي", "حاول مجددًا", "هزمت الثلاثة!", "ابدأ من جديد", "فوز", "خسارة"],
  hi: ["तीन दौर का मुकाबला। जिसके कुल अंक ज़्यादा, वही विजेता। बराबरी पर एक दौर और।", "आप", "नौसिखिया योद्धा", "मोटा बैरन", "लाल पंख वाला योद्धा", "दौर {n}", "अगला दौर", "आप जीत गए!", "आप हार गए", "बराबरी। एक दौर और!", "अगला प्रतिद्वंद्वी", "फिर कोशिश करें", "तीनों को हरा दिया!", "शुरू से खेलें", "जीत", "हार"],
  bn: ["তিন দফার লড়াই। মোট পয়েন্ট যার বেশি, সে জেতে। সমান হলে আরও এক দফা।", "আপনি", "শিক্ষানবিশ নাইট", "মোটা ব্যারন", "লাল পালকের নাইট", "দফা {n}", "পরের দফা", "আপনি জিতেছেন!", "আপনি হেরেছেন", "সমান। আরও এক দফা!", "পরের প্রতিপক্ষ", "আবার চেষ্টা করুন", "তিনজনকেই হারিয়েছেন!", "শুরু থেকে খেলুন", "জয়", "হার"],
  ur: ["تین دور کا مقابلہ۔ جس کے کل پوائنٹس زیادہ ہوں، وہ جیتے گا۔ برابری پر ایک دور اور۔", "آپ", "نوآموز شہسوار", "موٹا بیرن", "سرخ پر والا شہسوار", "دور {n}", "اگلا دور", "آپ جیت گئے!", "آپ ہار گئے", "برابر۔ ایک دور اور!", "اگلا حریف", "دوبارہ کوشش کریں", "تینوں کو ہرا دیا!", "شروع سے کھیلیں", "جیت", "ہار"],
  sw: ["Mizunguko mitatu. Mwenye jumla kubwa hushinda. Mkilingana, mzunguko mmoja zaidi.", "Wewe", "Shujaa mwanafunzi", "Baroni mnene", "Shujaa wa unyoya mwekundu", "Mzunguko wa {n}", "Mzunguko ujao", "Umeshinda!", "Umeshindwa", "Sare. Mzunguko mmoja zaidi!", "Mpinzani ajaye", "Jaribu tena", "Umewashinda wote watatu!", "Anza upya", "ushindi", "kushindwa"],
  ta: ["மூன்று சுற்றுகள். மொத்தப் புள்ளி அதிகம் பெற்றவர் வெற்றி. சமமானால் இன்னொரு சுற்று.", "நீங்கள்", "பயிற்சி வீரர்", "பருத்த பாரன்", "சிவப்பு இறகு வீரர்", "சுற்று {n}", "அடுத்த சுற்று", "வெற்றி!", "தோல்வி", "சமநிலை. இன்னொரு சுற்று!", "அடுத்த எதிராளி", "மீண்டும் முயல்க", "மூவரையும் வென்றீர்கள்!", "முதலிலிருந்து தொடங்கு", "வெற்றி", "தோல்வி"],
};

export const DICT = Object.fromEntries(Object.entries(T).map(([l, a]) => {
  if (a.length !== KEYS.length) throw new Error(`lang ${l}: ${a.length}/${KEYS.length}`);
  if (MORE[l]?.length !== MORE_KEYS.length) throw new Error(`lang ${l}: MORE`);
  return [l, Object.fromEntries([...KEYS.map((k, i) => [k, a[i]]), ...MORE_KEYS.map((k, i) => [k, MORE[l][i]])])];
}));

export function matchLang(code) {
  const c = String(code || '').toLowerCase();
  if (c.startsWith('zh')) return 'zh-TW';
  const p = c.split('-')[0];
  if (p === 'in') return 'id';
  return DICT[p] ? p : null;
}

let lang = 'en';
export const getLang = () => lang;
export function detectLang() {
  let saved = null;
  try { saved = localStorage.getItem('joust.lang'); } catch { /* 使えない端末 */ }
  const q = matchLang(new URLSearchParams(location.search).get('lang'));
  return q || matchLang(saved) || (navigator.languages || [navigator.language]).map(matchLang).find(Boolean) || 'en';
}
export const t = (k, p = {}) => DICT[lang][k].replace(/\{(\w+)\}/g, (_, n) => p[n] ?? '');
export function setLang(l, save) {
  lang = l;
  if (save) try { localStorage.setItem('joust.lang', l); } catch { /* 使えない端末 */ }
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' || l === 'ur' ? 'rtl' : 'ltr';
  document.title = t('title');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
}

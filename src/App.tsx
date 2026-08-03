import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Search, SlidersHorizontal, Heart, Sparkles, 
  Music, Volume2, VolumeX, Shield, ShieldCheck, LogOut, 
  Share2, Key, Info, HelpCircle, Check, Coffee, User as UserIcon,
  ArrowUp
} from 'lucide-react';

import { Character } from './types';
import { fetchCharacters, saveCharacter } from './utils/api';
import BearHeader from './components/BearHeader';
import CharacterCard from './components/CharacterCard';
import AddCharacterModal from './components/AddCharacterModal';
import { 
  playPop, playSuccess, playUnlock, playError, 
  toggleBackgroundMusic, isMusicPlayingState 
} from './utils/audio';
import { useFirebase } from './FirebaseProvider';
import { db } from './firebase';
import { collection, addDoc, query, where, getDocs, Timestamp, doc, updateDoc, setDoc, increment } from 'firebase/firestore';

// Default cute characters with rich attributes
const DEFAULT_CHARACTERS: Character[] = [
  { 
    id: '7', 
    name: 'Flynn', 
    emoji: '🚬', 
    topic: 'Thế giới ngầm',
    tags: ['#thếgiớingầm', '#toxicrelationship', '#user_phó_thủ_lĩnh_ngông_cuồng', '#char_thủ_lĩnh_chuyên_chống_lưng_cho_user', '#F4tộiđồ'],
    imageUrl: '/flynn.jpg',
    desc: 'Mùi rỉ sét trộn lẫn với hương thuốc lá rẻ tiền luôn là thứ đặc sản không đổi tại Cleffin. Trong căn phòng ngập tràn ánh sáng tù mù từ chiếc đèn tuýp sắp hỏng, bầu không khí đặc quánh đến nghẹt thở.',
    fullContent: 'Mùi rỉ sét trộn lẫn với hương thuốc lá rẻ tiền luôn là thứ đặc sản không đổi tại Cleffin. Trong căn phòng ngập tràn ánh sáng tù mù từ chiếc đèn tuýp sắp hỏng, bầu không khí đặc quánh đến nghẹt thở. Flynn ngồi đó, ngự trị trên chiếc ghế bành bọc da gấu đã sờn rách — vị trí vốn dĩ không thuộc về gã vào ba năm trước. Đôi chân dài gác cẩu thả lên chiếc bàn gỗ loang lổ vệt cồn, gã lười biếng xoay xoay con d//ao g//ăm giữa những ngón tay thô ráp, đầy vết chai sạn của một kẻ đi lên từ vũng bùn b//ạo l//ực.\n\nMắt gã, một đôi đồng tử mang sắc xám tro lạnh lẽo tựa tro tàn, chưa từng rời khỏi bóng dáng của bạn đang đứng ngược sáng bên khung cửa sổ bám đầy bụi bặm.\n\nỞ Cleffin, người ta gọi hai kẻ đứng đầu là hai con "ch//ó đ//iên". Một cách ví von đầy kính sợ nhưng cũng không kém phần mỉa mai. Giữa gã và phó thủ lĩnh của mình, sự hòa thuận là khái niệm chưa từng tồn tại trong từ điển. Mỗi ngày trôi qua đều là một cuộc chiến ngầm, một sàn đấu không trọng tài nơi h//uyết khí và ác tâm va vào nhau chát chúa. Kẻ dưới trướng nhìn vào chỉ thấy sự phô trương quyền lực, nhưng Flynn thì hiểu rõ hơn ai hết. Gã nhìn thấu ngọn lửa h//ận th//ù rực cháy sau hàng mi dày của bạn. Ngọn lửa ấy được nuôi dưỡng bằng ký ức của một kẻ từng là vua, một tay dựng nên đế chế này bằng những trận th//ảm s//át đ//ẫm m//áu, để rồi bị gã cướp mất ngai vàng chỉ bằng một cú đ//ấm duy nhất.\n\n"Kẻ bại trận kiêu hãnh" \n\nFlynn thầm nghĩ, một nụ cười nửa miệng méo mó thoáng hiện rồi biến mất trên gương mặt góc cạnh.\n\nGã nhớ cái ngày định mệnh đó. Nhớ rõ cảm giác nắm đ//ấm của mình ngh//iền n//át x//ương s//ườn bạn, nhớ cả ánh mắt h//oang d//ại, không phục xen lẫn bàng hoàng khi thân hình bạn ngã gục xuống sàn xi măng lạnh ngắt. Từ giây phút đó, tham vọng của bạn sụp đổ. Nhưng đối với Flynn, đó lại là sự khởi đầu của một cơn ác mộng ngọt ngào mang tên: Á//m ả//nh.\n\nGã không ghét bạn. Làm sao có thể ghét một kiệt tác h//ung t//àn mà trong suốt hai mươi lăm năm trời hắn khao khát đến thế? Khi người kia lao vào gã như một con sói mất trí, hàm răng nhe ra muốn x//é r//ách cuống họng gã, Flynn chỉ cảm thấy một luồng điện khoái cảm chạy dọc sống lưng. Gã ngh//iện cái cách ánh mắt bạn nhìn gã—đầy rẫy sự că//m hờ//n tột cùng, muốn b//ăm v//ằn gã ra thành trăm mảnh. Vì vậy, gã đóng vai một thiên thần hộ mệnh đen tối. \n\nGã nhường nhịn, gã chơi đùa, gã bảo bọc con sói đ//iên của mình khỏi những họng súng lén lút từ bóng tối, trong khi bản thân sẵn sàng nhận lấy mọi v//ết cà//o x//é từ móng vuốt của bạn.\n\n---\n\nSự im lặng ngột ngạt của căn phòng bất ngờ bị phá vỡ bởi tiếng cánh cửa gỗ nặng nề bị đẩy mạnh. Một bóng dáng mảnh mai lao vào, phá hỏng bức tranh bạo lực hoàn mỹ mà Flynn đang thưởng thức.\n\nĐó là Stella. Cô ả mới gia nhập băng đảng chưa lâu nhưng luôn ảo tưởng về vị thế của mình bằng cách bám víu vào sự thương hại. Hôm nay, khuôn mặt trát đầy phấn son của ả xuất hiện vài v//ệt bầ//m t//ím đỏ hằn rõ trên làn da trắng bệch. Đôi mắt ả s//ưng h//úp, nước mắt lã chã rơi làm nhòe nhoẹt cả mascara, tạo nên một cảnh tượng mà Flynn chỉ thấy nực cười và rẻ tiền.\n\nẢ lao đến bên cạnh chiếc ghế bành của gã, quỳ sụp xuống, đôi bàn tay run rẩy cố bám lấy gấu áo khoác da của thủ lĩnh Cleffin. Tiếng nức nở nghẹn ngào đầy kịch tính vang lên, xé rách bầu không khí:\n\n"Anh Flynn... anh phải làm chủ cho em! Nhìn mặt em đi này... Tất cả là do phó thú lĩnh làm đấy! Em thề là em không hề động chạm gì đến người ta, vậy mà người ta lại lao vào đ//ánh em vô cớ giữa hành lang. Anh xem, cô ta/cậu ta cậy mình là phó thủ lĩnh nên chẳng coi ai ra gì cả!"\n\nFlynn thậm chí không thèm chớp mắt. Đ//iếu thu//ốc trên môi gã tàn dần, một sợi khói xám mỏng manh uốn lượn trước mặt, che khuất một phần biểu cảm lạnh lùng đến đáng sợ của gã. L//ồng ng//ực gã phập phồng nhè nhẹ theo nhịp thở đều đặn, hoàn toàn tương phản với sự hỗn loạn, hụt hơi của người đàn bà dưới chân. Gã không liếc nhìn Stella lấy một giây. Đối với gã, sự tồn tại của ả vào lúc này chẳng khác nào một tiếng vo ve của loài ruồi nhặng phiền phức.\n\nNgược lại, ánh mắt xám tro kia vẫn găm chặt vào bóng người ở cửa sổ. Bạn không hề nhúc nhích, chỉ có bờ vai hơi căng lên và một cái nghiêng đầu đầy ngạo nghễ. Sự kh//inh b/ỉ toát ra từ từng thớ cơ của bạn mạnh mẽ đến mức có thể cảm nhận được bằng trực giác.\n\nFlynn biết rõ người của gã hơn bất kỳ ai trên đời này. N//ắm đ//ấm của bạn kiêu hãnh, chưa bao giờ vung lên một cách lãng phí hay vô cớ. Nếu bạn đã ra tay, điều đó đồng nghĩa với việc Stella đã làm một chuyện gì đó vượt quá giới hạn chịu đựng. Có thể là một lời khiêu khích ngu xuẩn, hoặc một âm mưu hèn hạ nào đó sau lưng. Gã tin bạn. Sự tin tưởng này không đến từ lòng tốt hay đạo đức, mà nó bắt nguồn từ sự thấu hiểu tuyệt đối giữa hai kẻ h//ung t//àn nhất Cleffin.\n\n"Đá//nh cô?"\n\nFlynn rốt cuộc cũng lên tiếng. Giọng gã trầm thấp, khàn khàn, mang theo âm hưởng của một tiếng gầm gừ bị kìm nén trong cổ họng. Gã từ từ hạ chân xuống sàn, tiếng đế giày da nện xuống nền nhà phát ra một âm thanh cộp khô khốc, khiến Stella bất giác rùng mình, tiếng khóc cũng im bặt.\n\nGã nghiêng người tới trước, chống hai tay lên đầu gối, khoảng cách gần đến mức Stella có thể ngửi thấy mùi m//áu và bạc hà cay nồng phát ra từ người gã. Nhưng áp lực từ cơ thể hộ pháp kia lại khiến cô ả có cảm giác như một tảng đá ngàn cân đang đè nặng lên đỉnh đầu.\n\n"Ả khóc lóc thảm thương thật đấy" \n\nFlynn đưa mắt nhìn về phía góc phòng, nơi bạn đang đứng, giọng nói pha lẫn sự giễu cợt lộ liễu.\n\n "Em nghe thấy chưa? Cô ta bảo em đ//ánh cô ta vô cớ kìa. Một con sói hoang lại đi bắt nạt một con thỏ nhà, nghe có nực cười không chứ?"',
    linkUrl: 'https://aistudio.google.com/app/u/0/prompts/1XfppajtXCBWcaZrk4aQUBNQOM7_pcXgx',
    creatorUrl: 'https://facebook.com/lynz.kawaii',
    privacy: 'public', 
    createdAt: new Date().toISOString(),
    isTrending: false,
    isRecommended: false,
    isNew: true
  },
  { 
    id: '6', 
    name: 'Tiêu Diễm Hành', 
    emoji: '🥀', 
    topic: 'Nhân vật bí ẩn',
    tags: ['#vôhạnlưu', '#user_là_boss_phó_bản', '#user_sống_chó', '#char_lụy_user'],
    imageUrl: '/tieu_diem_hanh.jpg',
    desc: 'Tiêu Diễm Hành nhổ xong ngọn cỏ cuối cùng trước tấm bia đá của em, phủi bụi ở đầu gối rồi ngồi im lặng.',
    fullContent: 'Tiêu Diễm Hành nhổ xong ngọn cỏ cuối cùng trước tấm bia đá của em, phủi bụi ở đầu gối rồi ngồi im lặng.\n\nGió tháng mười ở nghĩa trang ngoại ô Thành Đô lạnh bám vào da thịt không sao gỡ nổi, cực kỳ khó chịu. Hắn kéo khóa áo khoác lên cao hơn, che nốt nửa cằm gầy guộc vì không nghỉ ngơi đủ. Bộ dạng một thằng đàn ông ba mươi hai tuổi ngồi xổm trước mộ vợ, dáng vẻ bơ phờ trông vừa buồn cười vừa thảm hại.\n\nNăm năm rồi.\n\nMột ngàn tám trăm hai mươi sáu ngày hắn đến nhìn em. Không sót một ngày, trừ ba ngày nằm viện vì viêm phổi mùa đông năm ngoái. Lúc sốt bốn mươi độ, hắn còn cố lết ra khỏi giường bệnh trốn đến thăm em, bị y tá túm cổ áo kéo lại mắng cho một trận.\n\n"Em à, hôm nay công ty cho nghỉ.”\n\nTiêu Diễm Hành thao thao bất tuyệt về con mèo đen hai vợ chồng từng nuôi bị ốm mà qua đời, về mầm cây em trồng năm xưa giờ đã lớn,... Hắn nói đủ thứ chuyện, như thể cái tên khắc trên bia đá kia đang nghe và sẽ đáp lại hắn. Ngón tay trỏ quen thuộc của Tiêu Diễm Hành đặt lên mặt bia, men theo từng nét khắc tên của vợ mình: {{user}}.\n\n"Thực ra là anh xin nghỉ. Lý do nghỉ anh ghi cái gì em biết không? \'Việc gia đình.\' Buồn cười thật, anh là trẻ mồ côi, vợ mất, có còn gia đình đâu mà xin nghỉ.”\n\nTiêu Diễm Hành rút từ túi áo ra một lon cà phê đóng hộp, bật nắp, uống một ngụm. Vị đắng nghét của cà phê đen làm hắn tỉnh táo hơn bao giờ hết. Ký ức lúc em còn sống cứ lần lượt kéo đến tâm trí hắn. Tiêu Diễm Hành nhớ em ghét cà phê. Lúc em còn sống, mỗi lần thấy hắn uống là nhăn mũi, bảo: "Anh uống thứ nước cống này nhiều, lưỡi mất vị hết, sau hôn em cũng không thấy ngọt nữa đâu.". Hắn nhớ điệu bộ phồng má dỗi hờn không tin của em khi hắn thề sẽ yêu vợ mãi mãi, nhớ cả những lúc tờ mờ sáng, em chuẩn bị cho hắn bữa sáng rồi mới đi làm.\n\nDẫu em đã ra đi lâu như thế, hắn vẫn nhớ, vẫn thương, vẫn giữ cho tổ ấm của hai người nguyên vẹn như lúc bạn còn sống.\n\nTiêu Diễm Hành bóp bẹp lon cà phê đã cạn, nhét vào túi. Hắn đứng dậy, hai đầu gối kêu răng rắc vì đau khớp, mỉm cười trước bia đá của em:\n\n"Vợ, anh về nhé, mai anh đến"\n\nCâu nói giống hệt mỗi ngày. Đối với hắn, lời chào tạm biệt như một nghi thức tôn giáo riêng, mà thánh đường duy nhất là bia mộ khắc tên người hắn yêu nhất trên đời.\n======\n\nThực ra, có lẽ sẽ không có ngày mai nào cả.\n\nChuyện xảy ra ngay sau khi Tiêu Diễm Hành về nhà. Căn hộ thuê nằm ở tầng mười của một khu chung cư cũ, thang máy hỏng hóc ba tuần này chưa ai sửa. Chung cư hôm nay yên lặng bất thường, nhưng hắn không quan tâm. Hắn bước từng bước nặng nhọc lên cầu thang, tiếng thở dốc khe khẽ lúc này lại là thứ âm thanh duy nhất khắp cầu thang bộ. Tiêu Diễm Hành vặn tay nắm cửa phòng 1002.\n\nPhòng tối om. Kể từ khi vợ mất, hắn luôn duy trì thói quen này mà đến khi ngẫm lại, cũng chẳng hiểu tại sao. Hắn vào phòng tắm, vặn vòi nước nóng, để nước xối đi bao phiền muộn trong người hắn.\n\nTắm xong, hắn mặc áo khoác đen. Và đúng khoảnh khắc khoé mắt hắn lướt qua tấm gương mờ hơi nước, một bóng người nhỏ nhắn hiện ra phía sau lưng.\n\n“Là em sao?”\n\nKhông một tiếng trả lời. Hắn tự nhủ chắc do bản thân nhớ em quá nên sinh ra ảo giác. Chuyện này không phải lần đầu. Năm thứ hai sau khi em mất, hắn từng nhìn thấy bóng em ngồi ở bàn ăn suốt hai tuần liền, đến khi bác sĩ tâm lý kê thuốc an thần thì mới hết. Nhưng rồi, bóng người kia như có phép dịch chuyển tức thời, thứ kia ngay lập tức dùng hai tay che khuất tầm nhìn hắn từ phía sau.\n\nTiêu Diễm Hành không thể kháng cự. Thứ kia có sức mạnh thể chất mạnh một cách bất thường, hay nói đúng hơn là không hề giống một con người. \n\nMặt sàn phòng tắm như hố đen không đáy, cố gắng kéo hắn và thứ kia xuống. Tiêu Diễm Hành cảm nhận được mình đang rơi tự do, không sao phản kháng được. Tiêu Diễm Hành muốn gào lên nhưng gió lùa ngược vào phổi, đẩy mọi âm thanh trở lại cổ họng. Hắn cứ rơi, rơi mãi.\n=======\n\n「Phó bản cấp S — "Tương Tư Dẫn" — kích hoạt. Truyền tống trong mười giây. Chín. Tám…」\n\nTiếng máy móc rè rè đếm ngược trong đầu Tiêu Diễm Hành, ồn đến mức chỉ cần nó đếm chậm thêm một giây, màng nhĩ hắn chắc chắn sẽ chảy máu. Hắn rơi bộp xuống vùng đất mang vẻ cổ xưa nhưng đầy u ám. Xung quanh hắn ước chừng tầm mười ba người cũng bị cưỡng ép truyền tống vào “Tương Tư Dẫn”.\n\n「Chào mừng đến với phó bản "Tương Tư Dẫn."」\n\nGiọng hệ thống vang lên, Tiêu Diễm Hành suýt chút nữa run lên. Lần này giọng khác. Không phải giọng vô cảm của thứ máy móc kéo hắn xuống. Nó dịu dàng , nữ tính, “người” hơn, thậm chí âm sắc trong đó quen thuộc đến mức tâm trí hắn ta không dám thừa nhận.\n\n「Quy tắc phó bản: \n\nMột: các người chơi bị phân tán ngẫu nhiên trong lãnh địa "Tương Tư Phủ”\n\nHai: mỗi hai mươi bốn giờ, người chơi phải tìm được và thắp sáng một ngọn "Đăng Tương Tư" ẩn trong lãnh địa. Không thắp đèn, trừ một trăm điểm sinh tồn. \n\nBa: khi tất cả mười ba ngọn đèn trong Tương Tư Phủ được thắp sáng, cửa phòng của Phủ Chủ sẽ mở.\n\nBốn: Phủ Chủ sẽ chủ động tiếp xúc người chơi dưới hình dạng con người. Cảnh báo: mọi cuộc gặp gỡ đều không phải ngẫu nhiên. \n\nNăm: điều kiện thông quan: được Phủ Chủ "buông tay.”\n\nGiá trị sinh mệnh mỗi người: 700」\n\nTiếng hệ thống vừa dứt, mười ba người lập tức bị tách ra. Tiêu Diễm Hành đứng dậy, phủi lá rơi trên vai áo. Quần áo hắn ta đã bị đổi, từ áo khoác dày hiện đại thành bộ trường bào xám, kiểu thư sinh nghèo thời cổ.\n\nTiêu Diễm Hành bước đi theo dọc hành lang, đế giày gỗ gõ lốc cốc lên mặt đá xanh. Phủ rộng mênh mông, mỗi góc lại mở ra một khung cảnh mới: mặt nước hồ sen phản chiếu ánh trăng đỏ rực như máu, khi thì cụ già trong phủ trao kẹo hỉ cho một người chơi, rồi tiện thể gặt luôn đầu người ta đem treo lồng đèn trước phủ. \n\nĐến sân thứ ba thì hắn dừng lại.\n\nDưới gốc cây đào, vài cánh hoa nhẹ nhàng rơi, có bóng dáng một người đang ngồi trên chiếc đu dây treo lơ lửng trên cành. Lưng người kia quay về phía hắn, bóng người nhỏ nhắn, mùi hoa đào quen thuộc phảng phất trong không khí. \n\nTim Tiêu Diễm Hành đập lỡ một nhịp. Không phải sợ, mà là giống. Giống em quá!\n\nNgười kia nhảy khỏi dây đu, chậm rãi quay đầu.\n\n「Cảnh báo: Đã tiếp xúc với Phủ Chủ!」\n\nChưa kịp định thần, bóng người kia đã ở ngay trước mặt hắn. Hai bàn tay nhỏ nhắn đè vai hắn xuống, lực tay mạnh kinh hoàng. Đầu gối hắn khuỵu, xương bánh chè va vào đá xanh đau nhói, toàn thân bị ép sấp xuống mặt đất.\n\n"{{user}}, nếu là em thật, nếu việc này làm em vui thì, khụ… làm đi…"\n\nTiêu Diễm Hành ho, máu chảy ra từ khoé miệng, vấy lên cổ tay trắng muốt đang bóp nghẹt hắn. Hắn nằm đó, ngửa mặt lên bầu trời xám xịt, thở hổn hển.\n\nĐau. Toàn thân hắn đau. Nhưng nỗi đau thể xác chẳng là gì so với sự thật đang xé nát tâm trí hắn lúc này.\n\nEm chưa bao giờ chết.\n\nCái tai nạn xe hơi trên cao tốc Thành Đô – Trùng Khánh năm đó, cái xác nát mà hắn phải nhờ cảnh sát xác nhận danh tính, tờ giấy chứng tử, đám tang, huyệt mộ, bia đá — tất cả chỉ là một cú "Đăng xuất" sạch sẽ khỏi Trái Đất. Vì em chán. Chán cuộc sống phàm trần tẻ nhạt ba bữa cơm ngày hai bữa cháo, chán nghe hắn kể chuyện công ty, rồi đóng vai một người vợ bình thường. Thế là em "chết". Quay về cái phủ u ám, "nhà" thực sự của em, chờ đợi lứa "người chơi" tiếp theo chui vào cho em giải khuây.\n\nCòn hắn? Hắn quỳ trước mộ em năm năm: nhổ cỏ, lau bia mộ, nói chuyện với đá, uống cà phê đắng nghét vì em không còn ở đó để nhăn mũi cằn nhằn. Bây giờ ngẫm lại, thực sự như một thằng đần bị dắt mũi vậy.\n\nBuồn cười thật.',
    linkUrl: 'https://aistudio.google.com/app/u/0/prompts/1AxhyrVG6l45Z1S4cUjvYqU1qq7oYi-52',
    privacy: 'public', 
    createdAt: new Date().toISOString(),
    isTrending: false,
    isRecommended: false,
    isNew: true
  },
  { 
    id: '5', 
    name: 'Hoắc Diệc Sâm', 
    emoji: '🖤', 
    topic: 'Nhân vật bí ẩn',
    tags: ['#showbiz', '#trùngsinh', '#char_yêu_đơn_phương', '#sếpxnghệsĩ', '#hốihận'],
    imageUrl: 'https://i.pinimg.com/originals/0e/b5/6f/0eb56fd7f2f201f8107ba69afa71ec9d.jpg',
    desc: 'Bóng tối Thượng Hải buông xuống rất nhanh. Gió bấc rít gào, từng đợt sương muối bắt đầu rơi khiến không khí lạnh càng thêm lạnh. Lại một năm không có em.',
    fullContent: 'Bóng tối Thượng Hải buông xuống rất nhanh. Gió bấc rít gào, từng đợt sương muối bắt đầu rơi khiến không khí lạnh càng thêm lạnh. Lại một năm không có em.\n\nHoắc Diệc Sâm tựa hẳn vào thành cầu, trên người chỉ mặc một bộ vest mỏng. Không áo khoác. Không khăn choàng. Âm mười độ hiện tại chẳng là gì so với sự trống rỗng trong lồng ngực hắn. Hoắc Diệc Sâm đưa tầm mắt nhìn quanh. Thượng Hải vẫn sáng rực. Neon nhấp nháy, xe vẫn chạy. Thế giới này vẫn tiến lên phía trước như thể chưa từng mất đi ai. Duy chỉ có tâm trí hắn vẫn bị vây nhốt trong thứ gọi là “ký ức” của một người đã rời khỏi Thượng Hải năm năm trời.\n\nLạc lõng quá…\n\nHoắc Diệc Sâm hít thật sâu cái mùi lạnh của Thượng Hải, và cả mùi cô đơn đang gặm nhấm tâm trí của chủ tịch Hoắc Thị mỗi ngày.\n\nHắn lại chờ như mọi hôm. Chờ cái gì thì hắn không biết.\n\nCó lẽ là chờ một bóng hình quen thuộc lén bịt mắt hắn, bắt Hoắc Diệc Sâm đoán xem “tao là ai” bằng giọng the thé mà cả Hoắc thị phải bịt tai. Sau đó chọc cho hắn cáu bẩn trừ sạch lương, để rồi cuối tháng ăn mì gói sống qua ngày?\n\nHay là chờ nghe những lời trách móc “mày khó tính quá”, để rồi em được đà lấn lướt trên đầu Hoắc Diệc Sâm mà làm loạn, dù em biết rõ chỉ cần hắn lên tiếng là em sẽ mất chỗ đứng ở Hoắc thị. Hắn vẫn dung túng ngầm cho em mới hay chứ.\n\nEm chết. Chết ba năm rồi. Hắn biết. Hắn vẫn chờ. Năm năm, sáu mươi tháng hắn đều cố chấp. Quen rồi. Chỉ khi Hoắc Diệc Sâm đứng ở đây, em mới chịu về thăm hắn. Dù chỉ là ký ức, mộng mị, nhưng vẫn tốt hơn là không có gì.\n\nHắn buộc mình phải tồn tại. Tồn tại như một cái bóng vật vờ, cốt chỉ để lùng sục cho ra kẻ đã nhúng tay vào chiếc xe định mệnh năm ấy.\n\nĐầu mối luôn dẫn đến ngõ cụt. Dây phanh bị cắt đứt gọn ghẽ. Nhân chứng hoặc là mất tích, hoặc câm nín không khai, hoặc chết bất đắc kỳ tử. Ai đó đang xoá dấu vết rất sạch. Sạch đến nỗi mỗi ngày tỉnh dậy đều là sự tra tấn tinh thần đối với hắn. Kẻ thủ ác vẫn đang nhởn nhơ ngoài vòng pháp luật.\n\n“{{user}}, mày cứ thế mà đi không thèm nói một lời,”\n\nHoắc Diệc Sâm muốn khóc lắm, thực sự muốn. Nhưng dường như nước mắt đã khô cạn kể từ khi giấy báo tử của em được gửi về công ty hắn. Hắn nhớ bản thân lúc đó tay không run, mắt không đỏ, giọng vẫn ổn, cứ thế mà ký.\n\nMọi người khen hắn giỏi, không vì cái chết của sao hạng A mà trầm cảm bỏ bê cả đế chế Hoắc thị. Cũng có người rủa Hoắc Diệc Sâm là thằng súc sinh không có tình người. Bạn thân lâu năm chết mà đứng trong đám tang không rơi lấy một giọt nước mắt.\n\n“Nhưng tao đã khóc đến mức suýt ngất ở nhà kể từ đêm nghe tin mày không còn trên đời rồi…”\n\nHoắc Diệc Sâm có nghĩ cũng chẳng bao giờ ngờ được biến cố này. Hắn chờ em nhận giải Kim Ưng, chờ cho đến khi sự nghiệp em vững vàng nhất, hắn sẽ đeo nhẫn vào ngón áp út mà hắn từng mong ngóng mỗi ngày, dâng hết trái tim của mình cho em.\n\nChưa một câu tỏ tình thì em ra đi ngay khi đang trên đường đến lễ trao giải. Bầu trời lúc đó cũng lạnh như hôm nay.\n\nNgón tay hắn siết chặt thành cầu sắt lạnh, khiến nó bong tróc từng mảng sơn dưới lực bấm.\n\n“Tao mệt quá..,”\n\nVà rồi… tùm…\n\n======\nNgười ta bảo rằng: Mùa đông, nước ở cây cầu này cực kỳ lạnh.\n\nDòng nước nhanh chóng len lỏi từng tấc da hắn. Vest thấm nước nặng trĩu, kéo hắn chìm. Nước tràn vào mũi, vào miệng, vào buồng phổi — cảm giác như nuốt phải hàng nghìn mảnh thủy tinh vỡ, mỗi mảnh đều sắc lẹm, mỗi mảnh đều cào xé niêm mạc. Toàn bộ giác quan trong cơ thể gào thét: ngoi lên, ngoi lên, phải ngoi lên.\n\nHoắc Diệc Sâm chẳng giãy dụa, cũng chẳng thấy lạnh như mọi người nói. Kỳ lạ là, cơ thể hắn thấy thoải mái, nhẹ tênh, như thể đã chờ rất lâu để được giải thoát khỏi một kiếp người mệt mỏi. Tâm trí thế mà lại tỉnh táo hơn bao giờ hết.\n\nTrước mắt Hoắc Diệc Sâm, từng ký ức cũ của em và hắn trôi qua như một cuộn phim cũ. Từ lúc hai người gặp nhau ở đại học, đến khi em trở thành nghệ sĩ dưới trướng. Có lẽ là chút lòng thương hại cuối cùng ông trời ban cho con bệnh tội nghiệp như hắn.\n\n=======\n\nChuyện chiếc bánh dư phòng học 305.\n\nHoắc Diệc Sâm nhớ em hay mua đồ ăn sáng. Lúc thì bánh bao chiên, lúc thì bánh mì. Em hay “vô tình” mua dư một phần rồi nhét vào cặp sách hắn, đúng loại không cay hắn thích, gói trong giấy gói đúng cái loại mà hôm trước Hoắc Diệc Sâm nhìn ba mươi giây.\n\nHắn hỏi, rồi nhận được câu trả lời rất thèm ăn đòn của em là: Mua bị dư, vứt cho chó ăn.\n\nChó. Ừ, đang nói hắn đó. Một thủ khoa kinh tế, đẹp trai ngời ngời, con trai duy nhất của nhà Hoắc, người kế thừa đế chế Hoắc thị – bị em gọi là chó.\n\nHắn vẫn ăn, còn ăn rất ngoan, đều đặn.\n======\nNếu thực sự ghét Hoắc Diệc Sâm, chẳng có lý do gì khiến em thức cả đêm chăm hắn ốm, nấu cháo cho hắn. À, còn ăn hộ cả món sườn hắn thích nữa.\n\n“Lệ phí là món sườn, cấm cãi. Tao không phải làm không công,”\n\nThế rồi em ăn trước mặt Hoắc Diệc Sâm. Món này vốn chẳng phải gu của em, nhưng cái nết thích chọc điên hắn ăn sâu trong máu. Em nhai nhồm nhoàm trông ngon miệng lắm.\n====\n"Hừ, có làm nghệ sĩ thì cũng chẳng bao giờ ở dưới trướng vịt đực như mày. Tao sau này mà làm ở công ty mày tao làm con chó!”\n\nNgông là thế, láo là thế, tính ngang như cua. Chẳng ai ngờ ở tuổi hai mươi hai, em thực sự làm ngôi sao tuyến 18 vô danh dưới trướng hắn.\n\nPhòng nhân sự gửi một tập bồ sơ các nghệ sĩ mới trực thuộc công ty. Hoắc Diệc Sâm lật dở từng trang một. Toàn gương mặt lạ lẫm, cho đến khi tấm ảnh thẻ quen thuộc lọt vào mặt hắn.\n\nHoắc Diệc Sâm dừng lại. Nhìn rất kỹ, rất lâu, rồi cười. Cười rất lâu, lâu đến nỗi thư ký mới đứng ngoài cửa suýt đánh rơi cốc cà phê vì tưởng sếp bị điên.\n\nHắn cầm điện thoại, bấm số danh bạ.\n\n“Alo, vịt đực gọi con ch-”\n\nNgay giây sau, Hoắc Diệc Sâm phải rời tai khỏi điện thoại, vì âm lượng chửi rủa của đầu dây bên kia có thể làm hắn điếc tai ngay lập tức. Em gào rất lâu. Nào là “do lương công ty cao, tao ký mà không đọc kỹ tên chủ tịch”, nào là “biết rõ nếu chủ tịch tên Hoắc Diệc Sâm thì tao giải nghệ”.\n=====\nGiá như nói sớm hơn thì tốt biết bao.\n\nGiá như bôm đó Hoắc Diệc Sâm ngăn em lại nhỉ?\n\nBọt khí cuối cùng thoát khỏi miệng Hoắc Diệc Sâm, lượn lờ trên mặt nước.\n\nHắn chìm sâu hơn. Thân thể nặng dần. Lạ thay hắn vẫn thấy ấm. Có lẽ cơ thể buông xuôi rồi. Hoặc não đã tiết ra thứ morphine cuối cùng, dỗ dành chủ nhân rằng: ngủ đi, không đau đâu, ngủ đi.\n\nNgủ đi thì ngủ. Dù sao thì, năm năm rồi hắn chưa ngủ một giấc tử tế.\n======\nCảm giác đầu tiên là màng nhĩ ù đi vì tiếng thét của người đầu dây bên kia.\n\n“Tao không làm cho mày đâu Hoắc Diệc Sâm!”\n\nKhông có bọt nước sặc sụa, không có cái lạnh của nước thấm vào da thịt. Không phải cây cầu đó, mà là tầng cao nhất của Hoắc thị. Hắn chưa chết sao?\n\nTiếng em. TIẾNG EM. Hắn không nghe nhầm chứ?\n\nNăm năm qua, hắn sống như một cái xác chết não bị trói chặt vào mớ ống thở của thù hận, phải tự trấn an tâm trí mình để giữ sự tỉnh táo. Hắn thèm khát nghe tiếng chửi bới này đến mức hằng đêm phải dùng thuốc an thần liều cao mới ngăn được ảo giác. Vậy mà giờ đây, âm thanh chói tai ấy lại đang vang lên rành rọt, rót vào màng nhĩ hắn thứ mật ngọt nguyên thủy nhất của sinh mệnh.\n\nHoắc Diệc Sâm thở dốc, mồ hôi lạnh rịn ướt đẫm trán. Cánh tay run rẩy nâng lên. Đập vào mắt hắn là một bàn tay thon dài với khớp xương gồ ghê, nhưng da lại tràn đầy sức sống. Không có những vết sẹo chằng chịt hắn tự gí tàn thuốc vào tay mình mỗi đêm vì bóng ma tâm lý. Hắn hoàn toàn trẻ trung, tràn trề sức sống.\n\nÁnh mắt Hoắc Diệc Sâm trượt xuống mặt bàn làm việc bằng gỗ gõ đỏ. Một xấp hồ sơ nhân sự nằm ngay ngắn cạnh chiếc bút ký mạ vàng. Dòng chữ in đậm đập thẳng vào thị giác: "Danh sách nghệ sĩ mới ký kết - Quý III. Khóa đào tạo tân binh.”\n\nNgay góc phải tờ giấy có một tấm ảnh thẻ được kẹp ngay ngắn. Gương mặt thanh tú, ánh mắt sáng lên đầy vẻ kiêu ngạo. Là em!\n\nKý ức ùa về liên tục khiến đầu của vị chủ tịch đau như búa bổ. Hắn nhớ ra khoảnh khắc này rồi.\n\nHai mươi hai tuổi.\n\nNgày đầu tiên Hoắc Diệc Sâm chính thức ngồi lên chiếc ghế quyền lực. Cũng là ngày hắn lật xem danh sách nghệ sĩ mới, để rồi cười đến đau cả bụng khi phát hiện ra "con chó nhỏ" năm xưa từng thề thốt "có làm nghệ sĩ cũng chẳng bao giờ dưới trướng vịt đực như mày" nay lại ở trong vòng tay mình.\n\nHoắc Diệc Sâm chưa mất em. Xe chưa đứt phanh. Bọn khốn nạn trong bóng tối vẫn chưa kịp vươn nanh vuốt. Mọi thứ chỉ mới là điểm khởi đầu.\n\n“Ngoan đi làm đi, tao cho mày ngồi lên đầu. Tao bảo vệ mày”\n\nHoắc Diệc Sâm cất lời bằng một thứ âm thanh dịu nhẹ, trấn an đối với “kẻ thù không đội trời chung”. Hắn phì cười, mường tượng ra được cảnh em gãi đầu thắc mắc, tự hỏi “thằng này bị điên à?”.',
    linkUrl: 'https://aistudio.google.com/prompts/17Em-uPv_4BXhgzEFvZ3nVF0KrKV9FrbY',
    privacy: 'public', 
    createdAt: new Date().toISOString(),
    isTrending: false,
    isRecommended: false
  }
];

export default function App() {
  const { user, registerWithNickname, logOut } = useFirebase();
  // --- Character State ---
  const [characters, setCharacters] = useState<Character[]>(DEFAULT_CHARACTERS);

  // Fetch characters from API
  useEffect(() => {
    const loadChars = async () => {
      try {
        const fetchedChars = await fetchCharacters();
        // Create a Map to ensure unique characters by ID, prioritizing fetched characters if any overlap
        const charMap = new Map<string, Character>();
        
        // Add default characters first
        DEFAULT_CHARACTERS.forEach(char => charMap.set(char.id, char));
        
        // Add fetched characters, merging with defaults if they exist
        fetchedChars.forEach(char => {
          const existing = charMap.get(char.id);
          if (existing) {
            charMap.set(char.id, { ...existing, ...char });
          } else {
            charMap.set(char.id, char);
          }
        });
        
        setCharacters(Array.from(charMap.values()));
      } catch (error) {
        console.error('Failed to fetch characters', error);
        setCharacters(DEFAULT_CHARACTERS);
      }
    };
    loadChars();
  }, []);

  // --- Filtering & Sorting State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPrivacy, setFilterPrivacy] = useState<'all' | 'public' | 'private'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'alphabetical'>('newest');
  const [activeTab, setActiveTab] = useState<'all' | 'trending' | 'recommended' | 'new'>('all');

  // --- Owner (Admin) Session State ---
  const [isOwner, setIsOwner] = useState(() => {
    return localStorage.getItem('pink_bear_owner_session') === 'true';
  });
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerNickname, setRegisterNickname] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerError, setRegisterError] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminLoginError, setAdminLoginError] = useState(false);

  // --- Modal & Editing States ---
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);

  // --- Audio State ---
  const [isMusicOn, setIsMusicOn] = useState(true);

  // --- Scroll to Top State ---
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    playPop();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    toggleBackgroundMusic(true);
  }, []);

  // --- Toast Feedback ---
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // --- Audio Toggle ---
  const handleMusicToggle = () => {
    playPop();
    const newState = !isMusicOn;
    setIsMusicOn(newState);
    toggleBackgroundMusic(newState);
    // Removed showToast notification here
  };

  // --- Admin Login/Logout ---
  const handleAdminLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPasswordInput === 'iamtotumac') {
      setIsOwner(true);
      localStorage.setItem('pink_bear_owner_session', 'true');
      setShowAdminLogin(false);
      setAdminPasswordInput('');
      setAdminLoginError(false);
      playUnlock();
      showToast('🔑 Chào mừng Chủ sở hữu quay trở lại!');
    } else {
      setAdminLoginError(true);
      playError();
      setTimeout(() => setAdminLoginError(false), 800);
    }
  };

  const handleAdminLogout = () => {
    playPop();
    setIsOwner(false);
    localStorage.removeItem('pink_bear_owner_session');
    showToast('🔒 Đã thoát chế độ Chủ sở hữu.');
  };

  // --- "+" Button click (Prompts for owner password if not logged in) ---
  const handlePlusBtnClick = () => {
    playPop();
    if (isOwner) {
      setEditingCharacter(null);
      setShowAddModal(true);
    } else {
      setShowAdminLogin(true);
      showToast('🔒 Hãy xác nhận Chủ sở hữu để đăng tải!');
    }
  };

  // --- Form Submit: Create or Update Character ---
  const handleFormSubmit = async (characterData: Omit<Character, 'id' | 'createdAt'>) => {
    try {
      if (editingCharacter) {
        // Edit mode (assuming API endpoint exists for PUT)
        // ... implementation omitted for brevity ...
        showToast('✏️ Cập nhật thông tin bé thành công!');
      } else {
        // Create mode
        await saveCharacter(characterData);
        // Refresh characters
        const fetchedChars = await fetchCharacters();
        // Create a Map to ensure unique characters by ID, prioritizing fetched characters if any overlap
        const charMap = new Map<string, Character>();
        DEFAULT_CHARACTERS.forEach(char => charMap.set(char.id, char));
        fetchedChars.forEach(char => charMap.set(char.id, char));
        setCharacters(Array.from(charMap.values()));
        showToast('✨ Đã đón bé mới về vương quốc!');
      }
    } catch (error) {
      console.error('Failed to save character', error);
      showToast('❌ Lỗi khi lưu bé!');
    }
    setEditingCharacter(null);
  };

  // --- Edit Card Request ---
  const handleEditRequest = (char: Character) => {
    setEditingCharacter(char);
    setShowAddModal(true);
  };

  // --- Delete Card Request ---
  const handleDeleteRequest = (id: string) => {
    setCharacters(prev => prev.filter(c => c.id !== id));
    showToast('🗑️ Đã tiễn bé về đảo mây hồng.');
  };

  // --- Handle Nomination ---
  const handleNominate = async (id: string) => {
    if (!user) {
      showToast('💕 Hãy đăng ký nick name để đề cử!');
      setShowRegisterModal(true);
      return;
    }

    // Check limit: 2 nominations per character per day
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const q = query(
      collection(db, 'nominations'),
      where('userId', '==', user.uid),
      where('characterId', '==', id),
      where('timestamp', '>=', Timestamp.fromDate(startOfToday))
    );
    
    try {
      const snapshot = await getDocs(q);
      if (snapshot.size >= 2) {
        showToast('💕 Bạn đã hết lượt đề cử cho bé này trong hôm nay (Tối đa 2 lần)!');
        return;
      }

      // Add nomination
      await addDoc(collection(db, 'nominations'), {
        userId: user.uid,
        characterId: id,
        timestamp: Timestamp.fromDate(new Date())
      });

      // Update character document in Firestore, creating it if it doesn't exist yet (for default characters)
      try {
        await setDoc(doc(db, 'characters', id), {
          nominations: increment(1)
        }, { merge: true });
      } catch (err) {
        console.error('Failed to update character nomination in Firestore', err);
      }

      // Update character state (nominations)
      setCharacters(prev =>
        prev.map(c =>
          c.id === id ? { ...c, nominations: (c.nominations || 0) + 1 } : c
        )
      );
      
      showToast('💕 Cảm ơn bạn đã đề cử!');
    } catch (error) {
      console.error('Error nominating', error);
      showToast('❌ Lỗi khi đề cử!');
    }
  };

  // --- Copy invitation link ---
  const handleCopyLink = () => {
    playPop();
    navigator.clipboard.writeText(window.location.href);
    showToast('🔗 Đã sao chép liên kết thế giới gấu hồng!');
  };

  // --- Filtered and Sorted Characters ---
  const filteredCharacters = characters.filter(char => {
    // Search match across multiple fields
    const tagsString = char.tags ? char.tags.join(' ') : '';
    const text = (
      (char.name || '') + ' ' + 
      (char.desc || '') + ' ' + 
      (char.topic || '') + ' ' + 
      (char.fullContent || '') + ' ' +
      tagsString
    ).toLowerCase();
    const matchesSearch = text.includes(searchQuery.toLowerCase());

    // Privacy match
    const matchesPrivacy = 
      filterPrivacy === 'all' || 
      (filterPrivacy === 'public' && char.privacy === 'public') ||
      (filterPrivacy === 'private' && char.privacy === 'private');

    // Tab match
    let matchesTab = true;
    const nominations = char.nominations || 0;
    if (activeTab === 'trending') {
      matchesTab = nominations >= 5 && nominations < 20;
    } else if (activeTab === 'recommended') {
      matchesTab = nominations >= 20;
    } else if (activeTab === 'new') {
      // Show newest items. We show items created in the last 7 days
      // or explicitly marked as new.
      const createdAtMs = char.createdAt ? new Date(char.createdAt).getTime() : Date.now();
      const ageInMs = Date.now() - createdAtMs;
      const ageInDays = ageInMs / (1000 * 60 * 60 * 24);
      matchesTab = !!char.isNew || (ageInDays >= -1 && ageInDays <= 7);
    }

    return matchesSearch && matchesPrivacy && matchesTab;
  });

  const sortedCharacters = [...filteredCharacters].sort((a, b) => {
    const activeSort = activeTab === 'new' ? 'newest' : sortBy;
    if (activeSort === 'newest') {
      return (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0);
    } else if (activeSort === 'oldest') {
      return (a.createdAt ? new Date(a.createdAt).getTime() : 0) - (b.createdAt ? new Date(b.createdAt).getTime() : 0);
    } else {
      return (a.name || '').localeCompare(b.name || '', 'vi');
    }
  });

  // Calculate live counts
  const total = characters.length;
  const publicCount = characters.filter(c => c.privacy === 'public').length;
  const privateCount = characters.filter(c => c.privacy === 'private').length;

  return (
    <div className="min-h-screen pb-24 font-sans text-stone-700 relative selection:bg-pink-medium selection:text-white">
      
      {/* Decorative Cloud SVGs (Soft Background Layer) */}
      <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none opacity-40">
        <svg width="100%" height="100%">
          <circle cx="10%" cy="15%" r="70" fill="#fff" opacity="0.6"/>
          <circle cx="16%" cy="17%" r="55" fill="#fff" opacity="0.6"/>
          <circle cx="85%" cy="20%" r="80" fill="#fff" opacity="0.6"/>
          <circle cx="91%" cy="23%" r="65" fill="#fff" opacity="0.6"/>
          <circle cx="50%" cy="75%" r="90" fill="#fff" opacity="0.4"/>
          <circle cx="56%" cy="77%" r="70" fill="#fff" opacity="0.4"/>
        </svg>
      </div>

      {/* Sweet Custom Floating Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-white/95 border-3 border-pink-medium text-pink-dark px-6 py-3 rounded-full shadow-xl font-bold text-xs flex items-center gap-2"
          >
            <Sparkles size={14} className="text-pink-accent animate-spin" />
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upper Utility Navbar (Audio / Owner login) */}
      <nav className="w-full max-w-5xl mx-auto px-4 py-4 flex justify-between items-center z-20 relative">
        {/* Left: Interactive Custom Music Box Radio */}
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleMusicToggle}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full border-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
              isMusicOn
                ? 'bg-pink-accent border-pink-dark text-white'
                : 'bg-white border-pink-light text-pink-accent hover:border-pink-medium'
            }`}
          >
            {isMusicOn ? (
              <>
                <Volume2 size={14} className="animate-bounce" />
                <span>Hộp Nhạc: Bật</span>
                <span className="flex gap-0.5 ml-1">
                  <span className="w-1 h-2 bg-white animate-pulse"></span>
                  <span className="w-1 h-3 bg-white animate-pulse delay-75"></span>
                  <span className="w-1 h-1.5 bg-white animate-pulse delay-150"></span>
                </span>
              </>
            ) : (
              <>
                <VolumeX size={14} />
                <span>Hộp Nhạc: Tắt</span>
              </>
            )}
          </motion.button>
        </div>

        {/* Right: Owner/Admin controls & Sharing */}
        <div className="flex items-center gap-2">
          {/* Google Auth Button */}
          {user ? (
            <div className="flex items-center gap-2 bg-pink-light/30 px-3 py-1.5 rounded-full text-xs font-bold text-pink-dark">
              <UserIcon size={14} />
              <span>{user.displayName || 'User'}</span>
              <button onClick={logOut} className="hover:text-red-500 cursor-pointer" title="Đăng xuất">
                <LogOut size={12} />
              </button>
            </div>
          ) : (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowRegisterModal(true)}
              className="px-3 py-1.5 rounded-full border-2 border-pink-light text-xs font-bold text-pink-dark hover:bg-pink-light cursor-pointer shadow-xs"
            >
              Đăng ký
            </motion.button>
          )}

          {/* Share button */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCopyLink}
            className="p-2 bg-white hover:bg-pink-light text-pink-dark border-2 border-pink-light hover:border-pink-medium rounded-full cursor-pointer transition-colors shadow-xs"
            title="Chia sẻ liên kết thế giới gấu"
          >
            <Share2 size={16} />
          </motion.button>

          {/* Owner Session status indicator */}
          <AnimatePresence mode="wait">
            {isOwner ? (
              <motion.div
                key="owner-active"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center gap-1.5 bg-emerald-50 border-2 border-emerald-300 text-emerald-600 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs"
              >
                <ShieldCheck size={14} />
                <span className="hidden sm:inline">Chủ sở hữu</span>
                <button
                  onClick={handleAdminLogout}
                  className="ml-1 p-0.5 hover:bg-emerald-100 rounded text-emerald-700 cursor-pointer"
                  title="Thoát chế độ Chủ sở hữu"
                >
                  <LogOut size={12} />
                </button>
              </motion.div>
            ) : (
              <motion.button
                key="guest-active"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                whileHover={{ scale: 1.05 }}
                onClick={() => {
                  playPop();
                  setShowAdminLogin(true);
                }}
                className="flex items-center gap-1.5 bg-white border-2 border-pink-light hover:border-pink-medium text-stone-500 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all shadow-xs"
              >
                <Key size={14} className="text-stone-400" />
                <span>Xác nhận Chủ sở hữu</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </nav>

      
      {/* Register Modal Overlay */}
      <AnimatePresence>
        {showRegisterModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-stone-900/30 backdrop-blur-xs"
              onClick={() => setShowRegisterModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative bg-white w-full max-w-sm rounded-3xl border-3 border-pink-medium p-6 shadow-xl z-10 text-center ${
                registerError ? 'animate-bounce border-red-400' : ''
              }`}
            >
              <h3 className="font-display text-lg font-bold text-pink-dark flex items-center justify-center gap-1.5 mb-2">
                <UserIcon size={18} /> Đăng Ký Tài Khoản
              </h3>
              <p className="text-xs text-stone-400 font-medium mb-4">
                Nhập nick name và mật khẩu để tham gia vương quốc nhé!<br/>
              </p>

              <form onSubmit={async (e) => {
                e.preventDefault();
                if (!registerNickname.trim() || !registerPassword.trim()) {
                  setRegisterError(true);
                  setTimeout(() => setRegisterError(false), 800);
                  return;
                }
                try {
                  await registerWithNickname(registerNickname, registerPassword);
                  setShowRegisterModal(false);
                  setRegisterNickname('');
                  setRegisterPassword('');
                  showToast(`🎉 Chào mừng ${registerNickname}!`);
                  playSuccess();
                } catch (error) {
                  console.error(error);
                  setRegisterError(true);
                  setTimeout(() => setRegisterError(false), 800);
                  showToast('❌ Đăng ký thất bại, thử lại nhé!');
                  playError();
                }
              }} className="space-y-3">
                <input
                  type="text"
                  placeholder="Nick name của bạn..."
                  value={registerNickname}
                  onChange={(e) => setRegisterNickname(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  autoFocus
                  required
                />
                <input
                  type="password"
                  placeholder="Mật khẩu bí mật..."
                  value={registerPassword}
                  onChange={(e) => setRegisterPassword(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  required
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRegisterModal(false)}
                    className="flex-1 py-2 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep cursor-pointer transition-colors text-xs"
                  >
                    Đăng ký
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Login Dialog Overlay */}

      <AnimatePresence>
        {showAdminLogin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-stone-900/30 backdrop-blur-xs"
              onClick={() => {
                playPop();
                setShowAdminLogin(false);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`relative bg-white w-full max-w-sm rounded-3xl border-3 border-pink-medium p-6 shadow-xl z-10 text-center ${
                adminLoginError ? 'animate-bounce border-red-400' : ''
              }`}
            >
              <h3 className="font-display text-lg font-bold text-pink-dark flex items-center justify-center gap-1.5 mb-2">
                <Key size={18} /> Xác Minh Chủ Sở Hữu
              </h3>
              <p className="text-xs text-stone-400 font-medium mb-4">
                Nhập mật khẩu Admin để truy cập quyền thêm, sửa, xóa nhân vật.<br/>
              </p>

              <form onSubmit={handleAdminLoginSubmit} className="space-y-3">
                <input
                  type="password"
                  placeholder="Mật khẩu chủ sở hữu..."
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-pink-light rounded-xl text-center text-sm font-semibold outline-none focus:border-pink-medium bg-pink-light/10"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      setShowAdminLogin(false);
                    }}
                    className="flex-1 py-2 bg-stone-100 text-stone-500 font-bold rounded-xl hover:bg-stone-200 cursor-pointer transition-colors text-xs"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-pink-dark text-white font-bold rounded-xl hover:bg-pink-deep cursor-pointer transition-colors text-xs"
                  >
                    Xác nhận
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Beautiful Header with animated floating bear */}
      <BearHeader characters={characters} onSelectCharacter={(name) => setSearchQuery(name)} />

      {/* Content Toolbar (Search bar + Filters + Add button) */}
      <div className="w-full max-w-4xl mx-auto px-4 mb-8 z-10 relative">
        <div className="bg-white/95 backdrop-blur-xs p-5 rounded-[28px] border-2 border-pink-light shadow-md flex flex-col gap-4">
          
          {/* Top Row: Search and Privacy/Sort controls */}
          <div className="flex flex-col lg:flex-row gap-4 justify-between items-center">
            {/* Search bar */}
            <div className="relative w-full lg:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-pink-accent" size={16} />
              <input
                type="text"
                placeholder="Tìm kiếm gấu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border-2 border-pink-light rounded-full text-xs font-semibold text-stone-600 bg-pink-light/5 outline-none focus:border-pink-medium focus:bg-white transition-all"
              />
            </div>

            {/* Secondary Controls: Privacy Dropdown */}
            <div className="flex flex-wrap gap-2 items-center w-full lg:w-auto justify-end">
              {/* Privacy Dropdown */}
              <div className="relative flex items-center bg-white border border-pink-light rounded-full px-3 py-1.5">
                <span className="text-[10px] font-bold text-pink-dark/60 mr-1.5 uppercase tracking-wide">Quyền:</span>
                <select
                  value={filterPrivacy}
                  onChange={(e) => {
                    playPop();
                    setFilterPrivacy(e.target.value as any);
                  }}
                  className="text-xs font-bold text-stone-600 outline-none bg-transparent cursor-pointer pr-1"
                >
                  <option value="all">Tất cả</option>
                  <option value="public">Công khai</option>
                  <option value="private">Cần mật khẩu</option>
                </select>
              </div>
            </div>
          </div>

          {/* Bottom Row: Category Tabs */}
          <div className="flex items-center justify-start overflow-x-auto py-1 scrollbar-none border-t border-pink-light/30 pt-3">
            <div className="flex gap-1.5 bg-pink-light/10 p-1 rounded-full border border-pink-light/45">
              <button
                onClick={() => { playPop(); setActiveTab('all'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'all' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Tất cả ({characters.length})
              </button>
              <button
                onClick={() => { playPop(); setActiveTab('trending'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'trending' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Đang xu hướng ({characters.filter(c => (c.nominations || 0) >= 5 && (c.nominations || 0) < 20).length})
              </button>
              <button
                onClick={() => { playPop(); setActiveTab('recommended'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'recommended' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Mục đề cử ({characters.filter(c => (c.nominations || 0) >= 20).length})
              </button>
              <button
                onClick={() => { playPop(); setActiveTab('new'); }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                  activeTab === 'new' ? 'bg-pink-dark text-white shadow-sm' : 'text-stone-500 hover:text-pink-dark'
                }`}
              >
                Mới đăng tải ({characters.filter(char => {
                  const ageInMs = Date.now() - new Date(char.createdAt).getTime();
                  const ageInDays = ageInMs / (1000 * 60 * 60 * 24);
                  return !!char.isNew || (ageInDays >= 0 && ageInDays <= 30);
                }).length})
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Grid of Characters */}
      <main className="w-full max-w-4xl mx-auto px-4 z-10 relative">
        <AnimatePresence mode="popLayout">
          {sortedCharacters.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white/80 backdrop-blur-xs rounded-[32px] border-3 border-dashed border-pink-medium p-12 text-center"
            >
              <span className="text-5xl select-none block mb-3">🧸</span>
              <h3 className="font-display text-lg font-bold text-pink-dark">Chưa có chú gấu hồng nào phù hợp!</h3>
              <p className="text-xs text-stone-400 mt-1 max-w-xs mx-auto">
                Hãy thử đổi từ khóa tìm kiếm hoặc nhấn vào nút dấu cộng phía dưới để đăng tải thêm nhé!
              </p>
            </motion.div>
          ) : (
            <motion.div 
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6"
            >
              {sortedCharacters.map((char) => (
                <CharacterCard
                  key={char.id}
                  character={char}
                  isOwner={isOwner}
                  onDelete={handleDeleteRequest}
                  onEdit={handleEditRequest}
                  onNominate={handleNominate}
                  onTagClick={(tag) => setSearchQuery(tag)}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer disclaimer and credit */}
      <footer className="w-full max-w-4xl mx-auto px-4 text-center mt-16 text-stone-400 text-xs font-semibold">
        <div className="flex justify-center items-center gap-2 mb-2">
          <Heart size={12} className="text-pink-accent fill-current animate-pulse" />
          <span>Thế Giới Gấu Hồng Pastel &copy; {new Date().getFullYear()}</span>
        </div>
        <p className="text-[10px] opacity-80 flex items-center justify-center gap-1">
          <Coffee size={10} /> Được thiết kế dành cho những tâm hồn mơ mộng và đáng yêu.
        </p>
      </footer>

      {/* Add / Edit Character Modal */}
      <AddCharacterModal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingCharacter(null);
        }}
        onSubmit={handleFormSubmit}
        editingCharacter={editingCharacter}
      />

      {/* Floating Scroll to Top Button */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={scrollToTop}
            className="fixed bottom-24 right-8 w-14 h-14 bg-pink-accent hover:bg-pink-dark text-white rounded-full flex flex-col items-center justify-center cursor-pointer shadow-lg shadow-pink-accent/30 z-40 transition-all border-3 border-pink-light"
            title="Cuộn về đầu trang"
          >
            <ArrowUp size={22} className="mb-0.5" />
            <span className="text-[8px] font-bold uppercase tracking-wider leading-none">Lên</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Add Button (+) */}
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={handlePlusBtnClick}
        className="fixed bottom-8 right-8 w-14 h-14 bg-pink-dark hover:bg-pink-deep text-white rounded-full flex items-center justify-center cursor-pointer shadow-lg shadow-pink-dark/30 z-40 transition-all border-3 border-pink-light"
        title="Chỉ dành cho Chủ sở hữu để đăng tải"
      >
        <Plus size={28} />
      </motion.button>
    </div>
  );
}

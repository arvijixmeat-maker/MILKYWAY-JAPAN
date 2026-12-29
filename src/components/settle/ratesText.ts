/** 화면 글 — 오너 디자인 그대로(몽골어 · 한국어) */
export const TX = {
  mn: { title: 'Зардлын үнийн жагсаалт', desc: 'Үнээ бичихэд хөтчийн тооцоонд шууд орно.',
    paste: 'Excel-ээс буулгах', pasteTitle: 'Excel-ээс олон үнэ нэг дор', pasteHelp: 'Нэр, үнэ хоёр баганыг хуулж тавина. Нэр таарвал үнэ нь солигдоно, үгүй бол шинэ мөр нэмэгдэнэ.', pastePh: 'Морь\t35000\nТэмээ\t30000', pasteCat: 'Шинэ мөрийн ангилал', change: 'Солих', isNew: 'Шинэ', pasteGo: (n: number) => n + ' мөр оруулах',
    fuelL: 'Бензин 1 литр', yenL: 'Ханш ¥1',
    cat: { other: 'Нийтлэг зардал', meal: 'Хоол', entry: 'Тасалбар', activity: 'Үйл ажиллагаа', fuel: 'Шатахуун', stay: 'Байр', staff: 'Цалин' },
    hName: 'Нэр', hCalc: 'Тооцох арга', hPrice: 'Үнэ', noPrice: 'Үнэ оруулах',
    b_once: 'Аялалд нэг удаа', b_day: 'Өдөр бүр', b_personDay: '1 хүн × өдөр', b_night: 'Шөнө бүр', byLiter: 'Өдрийн литрээр', byFixed: 'Өдөрт тогтмол дүн',
    w_g: 'Зөвхөн зочин', w_gs: 'Зочин + хөтөч', p_team: 'Баг, 1 шөнө', p_room: '1 өрөө, 1 шөнө', needRc: 'Баримт авна', perDay: 'Өдөрт', more: 'Бусад тохиргоо', less: 'Хураах', guideName: 'Хөтөчид харагдах нэр', guideHint: 'Хөтөчид харагдах тул монголоор бичнэ үү.', kw: 'Түлхүүр үг', kwPh: 'морь, 乗馬', kwHint: 'Таслалаар тусгаарлана', active: 'Ашиглах', off: 'Ашиглахгүй', minDays: 'Хамгийн бага өдөр', del: 'Устгах',
    base: 'Үндсэн', newRow: '+ Нэмэх', add: 'Нэмэх',
    addStays: 'Зочид буудлуудыг нэмэх',
    cancel: 'Болих', revert: 'Буцаах', save: 'Хадгалах', saved: 'Хадгаллаа', dirty: (n: number) => 'Хадгалаагүй ' + n + ' өөрчлөлт', added: 'нэмсэн', removed: 'устгасан', edited: 'засварласан' },
  ko: { title: '정산 단가표', desc: '단가만 적으면 가이드 정산에 그대로 들어가요.',
    paste: '엑셀에서 붙여넣기', pasteTitle: '엑셀 단가 한 번에 넣기', pasteHelp: '이름과 단가 두 열을 복사해 붙여 주세요. 이름이 같으면 단가를 바꾸고, 없으면 새로 추가해요.', pastePh: 'Морь\t35000\nТэмээ\t30000', pasteCat: '새 항목의 분류', change: '변경', isNew: '새 항목', pasteGo: (n: number) => n + '개 넣기',
    fuelL: '휘발유 1리터', yenL: '환율 ¥1',
    cat: { other: '공통 항목', meal: '식사', entry: '입장료', activity: '체험', fuel: '연료', stay: '숙박', staff: '인건비' },
    hName: '이름', hCalc: '계산 방식', hPrice: '단가', noPrice: '단가 적기',
    b_once: '투어당 한 번', b_day: '하루마다', b_personDay: '1인 × 하루', b_night: '1박마다', byLiter: '하루 리터로', byFixed: '하루 정액',
    w_g: '손님만', w_gs: '손님 + 가조', p_team: '팀 전체 1박', p_room: '1실 1박', needRc: '영수증 필요', perDay: '하루', more: '다른 설정', less: '접기', guideName: '가이드에게 보이는 이름', guideHint: '가이드가 보는 이름이라 몽골어로 적어 주세요.', kw: '찾을 말', kwPh: 'морь, 乗馬', kwHint: '쉼표로 나눠 적어요', active: '사용', off: '사용 안 함', minDays: '최소 일수', del: '삭제',
    base: '기본', newRow: '+ 추가', add: '추가',
    addStays: '호텔 목록 불러오기',
    cancel: '취소', revert: '되돌리기', save: '저장', saved: '저장했어요', dirty: (n: number) => '저장하지 않은 변경 ' + n + '건', added: '추가', removed: '삭제', edited: '수정' }
};

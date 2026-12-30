import { Hono } from 'hono';
import { createNotification } from './index';
import { getSessionUser } from '../../lib/userAuth';
import { sendAdminEmail } from '../../lib/adminMail';
import { recordQuoteMailResult } from '../../lib/quoteTracking';
import { readReservationHistory, recordCustomerMailFailure } from '../../lib/historyLog';

interface Env {
    DB: any;
    RESEND_API_KEY: string;
    ADMIN_EMAIL: string;
}

const app = new Hono<{ Bindings: Env }>();

const FROM = 'Milkyway Japan <noreply@mongolryokou.com>';
const SITE_URL = 'https://mongolryokou.com';
const CONTACT_EMAIL = 'info@mongolryokou.com';

async function sendEmail(apiKey: string, to: string | string[], subject: string, html: string) {
    const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            from: FROM,
            to: Array.isArray(to) ? to : [to],
            subject,
            html,
            reply_to: CONTACT_EMAIL,
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Resend error: ${err}`);
    }

    return res.json();
}

function escapeHtml(value: unknown) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function money(value: unknown) {
    if (value === null || value === undefined || value === '') return '-';
    if (typeof value === 'number') return `${value.toLocaleString('ja-JP')}円`;
    return escapeHtml(value);
}

function fieldRows(rows: Array<[string, unknown]>) {
    return rows
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([label, value]) => `
            <tr>
                <th>${escapeHtml(label)}</th>
                <td>${escapeHtml(value)}</td>
            </tr>
        `)
        .join('');
}

function cta(label: string, url: string) {
    return `
        <div class="cta-wrap">
            <a class="btn" href="${escapeHtml(url)}">${escapeHtml(label)}</a>
            <p class="url-note">開けない場合はこちらをコピーしてください：<br><span>${escapeHtml(url)}</span></p>
        </div>
    `;
}

function baseLayout(preheader: string, content: string) {
    return `<!doctype html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Milkyway Japan</title>
<style>
  body{margin:0;padding:0;background:#f3f7f6;color:#102522;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Hiragino Sans","Yu Gothic",Meiryo,sans-serif;line-height:1.65;}
  .preheader{display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;}
  .wrap{max-width:640px;margin:28px auto;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 10px 30px rgba(15,118,110,.12);}
  .header{background:#0f766e;padding:30px 34px;color:#fff;}
  .brand{font-size:13px;letter-spacing:.18em;text-transform:uppercase;opacity:.82;margin:0 0 8px;}
  .header h1{font-size:22px;line-height:1.35;margin:0;font-weight:800;}
  .body{padding:34px;}
  .lead{font-size:16px;font-weight:700;margin:0 0 14px;color:#102522;}
  p{font-size:14px;margin:0 0 16px;color:#365a55;}
  .notice{background:#ecfdf9;border:1px solid #c8eee5;border-radius:14px;padding:16px 18px;margin:22px 0;color:#234d47;font-size:14px;}
  .panel{border:1px solid #e4eeeb;border-radius:14px;overflow:hidden;margin:22px 0;background:#fbfefd;}
  .panel-title{margin:0;padding:13px 16px;background:#f2faf8;color:#0f766e;font-size:13px;font-weight:800;letter-spacing:.04em;}
  table{width:100%;border-collapse:collapse;}
  th,td{font-size:14px;padding:12px 16px;border-top:1px solid #e4eeeb;vertical-align:top;}
  th{width:34%;text-align:left;color:#6b817d;font-weight:700;background:#fbfefd;}
  td{color:#122d29;font-weight:650;text-align:right;}
  .steps{padding-left:18px;margin:10px 0 0;color:#365a55;font-size:14px;}
  .steps li{margin:6px 0;}
  .cta-wrap{text-align:center;margin:28px 0 20px;}
  .btn{display:inline-block;background:#0f766e;color:#fff!important;text-decoration:none;border-radius:12px;padding:14px 28px;font-size:15px;font-weight:800;}
  .url-note{font-size:12px;color:#78918d;margin-top:10px;word-break:break-all;}
  .url-note span{color:#0f766e;}
  .footer{background:#f7faf9;padding:22px 34px;text-align:center;font-size:12px;color:#6b817d;}
  .footer a{color:#0f766e;text-decoration:none;font-weight:700;}
  @media(max-width:680px){.wrap{margin:0;border-radius:0}.header,.body,.footer{padding-left:22px;padding-right:22px}th,td{display:block;width:auto;text-align:left}td{padding-top:0;border-top:none}th{padding-bottom:4px}}
</style>
</head>
<body>
<div class="preheader">${escapeHtml(preheader)}</div>
<div class="wrap">${content}</div>
</body>
</html>`;
}

function footer() {
    return `
        <div class="footer">
            Milkyway Japan / Mongolia Milky Way Travel<br>
            <a href="${SITE_URL}">mongolryokou.com</a> · <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>
        </div>
    `;
}

export function tplReservationRequested(data: any) {
    return baseLayout('ご予約リクエストを受け付けました。予約金のお支払い方法をご案内します。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>ご予約リクエストを受け付けました</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>この度はMilkyway Japanへお申し込みいただき、誠にありがとうございます。担当者が内容を確認し、予約金のお支払い方法と今後の流れをご案内いたします。</p>
  <div class="panel">
    <p class="panel-title">予約内容</p>
    <table>${fieldRows([
        ['予約番号', data.reservationId || data.reservationNumber],
        ['ツアー名', data.productName],
        ['予約金', money(data.depositAmount)],
        ['現地お支払い予定額', money(data.localAmount)],
    ])}</table>
  </div>
  <div class="notice">
    <strong>今後の流れ</strong>
    <ol class="steps">
      <li>PayPalインボイスを別途メールでお送りします。</li>
      <li>予約金のご入金確認後、手配を開始します。</li>
      <li>確定日程表、契約書、ガイド情報を順番にご案内します。</li>
    </ol>
  </div>
  ${cta('予約状況を確認する', `${SITE_URL}/mypage/reservations${data.reservationDbId ? `/${data.reservationDbId}` : ''}`)}
</div>
${footer()}`);
}

export function tplPaymentConfirmed(data: any) {
    return baseLayout('ご予約金のご入金を確認いたしました。今後の手配についてご案内します。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>ご予約金のご入金を確認いたしました</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>ご予約金のお支払いを確認いたしました。ありがとうございます。ご旅行の現地手配を順次進めてまいります。</p>
  <div class="panel">
    <p class="panel-title">ご入金内容</p>
    <table>${fieldRows([
        ['予約番号', data.reservationNumber || data.reservationId],
        ['ツアー名', data.productName],
        ['ご入金額', money(data.paymentAmount)],
        ['現地お支払い予定額', money(data.balanceAmount)],
    ])}</table>
  </div>
  <div class="notice">
    <strong>今後の流れ</strong>
    <ol class="steps">
      <li>宿泊、車両、ガイドなどの現地手配を進めます。</li>
      <li>確定日程表と海外旅行契約書を順番にご案内します。</li>
      <li>残金のお支払い方法と期限は、ご出発前に改めてご案内します。</li>
    </ol>
  </div>
  ${cta('予約状況を確認する', `${SITE_URL}/mypage/reservations${data.reservationDbId ? `/${data.reservationDbId}` : ''}`)}
</div>
${footer()}`);
}

/** 예약 확정 안내 — 관리자가 직접 확정하면서 「메일 보내기」를 골랐을 때만 나간다 (functions/lib/customerMail.ts) */
export function tplReservationConfirmed(data: any) {
    const steps = [
        ...(data.depositPaid ? [] : ['予約金のお支払いがお済みでない場合は、PayPalの請求書よりお手続きをお願いいたします。']),
        ...(data.docsSent ? [] : ['確定日程表と海外旅行契約書を、別途メールでお送りします。']),
        '海外旅行契約書のページで、ご参加者様の情報とフライト情報をご記入ください。',
        '残金は、モンゴル到着後にガイドへ日本円の現金でお支払いください。',
    ];
    return baseLayout('ご予約が確定しました。ご予約内容と今後の流れをご確認ください。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>ご予約が確定しました</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>この度はMilkyway Japanをお選びいただき、誠にありがとうございます。${data.depositPaid ? '予約金のご入金を確認し、' : ''}下記の内容でご予約を確定いたしました。</p>
  <div class="panel">
    <p class="panel-title">ご予約内容</p>
    <table>${fieldRows([
        ['予約番号', data.reservationNumber],
        ['ツアー名', data.productName],
        ['旅行期間', data.travelDates],
        ['人数', data.people],
        ['旅行代金合計', data.totalAmount ? money(data.totalAmount) : ''],
        [data.depositPaid ? '予約金（ご入金済み）' : '予約金', data.depositAmount ? money(data.depositAmount) : ''],
        ['現地お支払い額', data.balanceAmount ? money(data.balanceAmount) : ''],
    ])}</table>
  </div>
  <div class="notice">
    <strong>今後の流れ</strong>
    <ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
  </div>
  <p>ご不明な点やご要望がございましたら、このメールへそのままご返信ください。</p>
  ${cta('予約内容を確認する', `${SITE_URL}/mypage/reservations${data.reservationDbId ? `/${data.reservationDbId}` : ''}`)}
</div>
${footer()}`);
}

/** 계약서 작성 요청 — 관리자가 「작성 요청」을 눌렀을 때만 나간다 */
export function tplContractReminder(data: any) {
    return baseLayout('海外旅行契約書のご記入をお願いいたします。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>海外旅行契約書のご記入のお願い</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>先日ご案内した海外旅行契約書について、ご記入がまだ確認できておりません。ご旅行の手配を進めるため、お手すきの際に下記のページよりご記入をお願いいたします。</p>
  <div class="panel">
    <p class="panel-title">ご旅行情報</p>
    <table>${fieldRows([
        ['予約番号', data.reservationNumber],
        ['ツアー名', data.productName],
        ['旅行期間', data.travelDates],
    ])}</table>
  </div>
  <div class="notice">
    <strong>ご記入いただく内容</strong>
    <ol class="steps">
      <li>ご参加者様全員のお名前（パスポート表記）、生年月日、性別、お電話番号</li>
      <li>往復のフライト情報</li>
      <li>契約内容のご確認とご署名</li>
    </ol>
  </div>
  <p>航空券がまだお決まりでない場合は、フライト以外の項目を先にご記入いただき、決まりしだい同じページからご入力ください。行き違いですでにご記入がお済みの場合は、ご容赦ください。</p>
  ${cta('契約書を記入する', `${SITE_URL}/documents/contract/${data.reservationDbId || ''}`)}
</div>
${footer()}`);
}

/** 고객이 계약서를 작성했다는 관리자 알림 — 여권 정보는 메일에 넣지 않고 관리자 화면에서 본다 */
export function tplAdminContractSubmitted(data: any) {
    return baseLayout('고객이 여행 계약서를 작성했습니다.', `
<div class="header">
  <p class="brand">Admin Notice</p>
  <h1>${data.updated ? '고객이 계약서 내용을 고쳤습니다' : '고객이 계약서를 작성했습니다'}</h1>
</div>
<div class="body">
  <p>여행자 정보와 항공편을 관리자 화면에서 확인해 주세요.</p>
  <div class="panel">
    <p class="panel-title">예약 정보</p>
    <table>${fieldRows([
        ['예약번호', data.reservationNumber],
        ['고객명', data.customerName],
        ['상품', data.productName],
        ['도착편', data.arrival],
        ['출발편', data.departure],
    ])}</table>
  </div>
  ${cta('예약 열기', `${SITE_URL}/admin/reservations?open=${data.reservationDbId || ''}`)}
</div>
${footer()}`);
}

function tplAdminNewReservation(data: any) {
    return baseLayout('新しい予約が入りました。管理画面で内容を確認してください。', `
<div class="header">
  <p class="brand">Admin Notice</p>
  <h1>新しい予約が入りました</h1>
</div>
<div class="body">
  <p>管理画面で予約内容を確認し、PayPalインボイスと手配状況を更新してください。</p>
  <div class="panel">
    <p class="panel-title">予約情報</p>
    <table>${fieldRows([
        ['予約番号', data.reservationId || data.reservationNumber],
        ['お客様名', data.customerName],
        ['ツアー名', data.productName],
        ['メール', data.customerEmail],
        ['電話番号', data.customerPhone],
        ['予約金', money(data.depositAmount)],
    ])}</table>
  </div>
  ${cta('管理画面を開く', `${SITE_URL}/admin/reservations`)}
</div>
${footer()}`);
}

function tplQuoteReceived(data: any) {
    return baseLayout('お見積りリクエストを受け付けました。担当者よりご連絡します。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>お見積りリクエストを受け付けました</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>ご希望内容を確認のうえ、担当者より通常24時間以内にご連絡いたします。日程、人数、ご予算に合わせて最適なプランをご提案します。</p>
  <div class="panel">
    <p class="panel-title">ご相談内容</p>
    <table>${fieldRows([
        ['内容', data.productName || data.destination || 'オーダーメイド旅行相談'],
    ])}</table>
  </div>
  ${cta('マイページを確認する', `${SITE_URL}/mypage/estimates`)}
</div>
${footer()}`);
}

function tplAdminNewQuote(data: any) {
    return baseLayout('新しい見積り相談が入りました。', `
<div class="header">
  <p class="brand">Admin Notice</p>
  <h1>新しい見積り相談が入りました</h1>
</div>
<div class="body">
  <div class="panel">
    <p class="panel-title">相談者情報</p>
    <table>${fieldRows([
        ['お客様名', data.customerName],
        ['メール', data.customerEmail],
        ['電話番号', data.customerPhone],
        ['内容', data.productName || data.destination],
    ])}</table>
  </div>
  ${cta('見積り管理を開く', `${SITE_URL}/admin/quotes`)}
</div>
${footer()}`);
}

function tplGuideAssigned(data: any) {
    // 숙소만 정해졌을 때는 가이드가 정해졌다고 쓰지 않는다
    const guide = !!data.guideName;
    return baseLayout(guide ? '担当ガイドと宿泊情報をご案内します。' : '宿泊先をご案内します。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>${guide ? '担当ガイド・宿泊先のご案内' : '宿泊先のご案内'}</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>${guide ? 'ご旅行の担当ガイドおよび現地手配情報' : 'ご旅行の宿泊先'}が決まりましたのでご案内いたします。出発前の確認事項がある場合は、担当者より追加でご連絡します。</p>
  <div class="panel">
    <p class="panel-title">${guide ? '担当情報' : 'ご旅行情報'}</p>
    <table>${fieldRows([
        ['ツアー名', data.productName],
        ['担当ガイド', data.guideName],
        ['ガイド連絡先', data.guidePhone],
    ])}</table>
  </div>
  ${cta('予約詳細を確認する', `${SITE_URL}/mypage/reservations${data.reservationDbId ? `/${data.reservationDbId}` : ''}`)}
</div>
${footer()}`);
}

function tplEstimateCompleted(data: any) {
    return baseLayout('お見積りが完成しました。内容をご確認ください。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>お見積りが完成しました</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>ご希望内容に合わせたモンゴル旅行プランのお見積りをご用意しました。内容をご確認のうえ、ご不明点や調整希望がございましたらお気軽にご返信ください。</p>
  <div class="panel">
    <p class="panel-title">お見積り概要</p>
    <table>${fieldRows([
        ['目的地', data.destination],
        ['合計金額', money(data.totalAmount)],
    ])}</table>
  </div>
  ${data.adminNote ? `<div class="notice"><strong>担当者メモ</strong><br>${escapeHtml(data.adminNote).replace(/\n/g, '<br>')}</div>` : ''}
  ${cta('お見積り・旅行日程を確認する', `${SITE_URL}/estimate/${data.quoteId || data.reservationId || ''}`)}
  ${data.estimateUrl ? `<p style="text-align:center;margin-top:8px"><a href="${escapeHtml(data.estimateUrl)}" style="color:#0f766e;font-size:13px">外部見積書(PDF/資料)はこちら</a></p>` : ''}
</div>
${footer()}`);
}

function tplContractReady(data: any) {
    // 보안: 링크는 UUID(reservationDbId)로 — 추측 가능한 예약번호(reservationId=MNxxx)는 URL에 쓰지 않음
    const url = data.contractUrl || `${SITE_URL}/documents/contract/${data.reservationDbId || ''}`;
    return baseLayout('海外旅行契約書をご用意しました。内容をご確認ください。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>海外旅行契約書のご案内</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>海外旅行契約書をご用意しました。旅行条件、旅行者情報、お支払い内容をご確認ください。修正が必要な場合は、このメールへご返信ください。</p>
  <div class="panel">
    <p class="panel-title">契約書情報</p>
    <table>${fieldRows([
        ['ツアー名', data.productName],
        ['旅行期間', data.travelDates],
        ['予約番号', data.reservationNumber || data.reservationId],
    ])}</table>
  </div>
  <div class="notice">予約金のご入金確認後、契約内容に基づき現地手配を進めます。</div>
  ${cta('契約書を確認する', url)}
</div>
${footer()}`);
}

function tplItineraryReady(data: any) {
    // 보안: 링크는 UUID(reservationDbId)로 — 추측 가능한 예약번호(reservationId=MNxxx)는 URL에 쓰지 않음
    const url = data.itineraryUrl || `${SITE_URL}/documents/itinerary/${data.reservationDbId || ''}`;
    return baseLayout('確定日程表をご用意しました。集合時間、宿泊先、行程をご確認ください。', `
<div class="header">
  <p class="brand">Milkyway Japan</p>
  <h1>確定日程表のご案内</h1>
</div>
<div class="body">
  <p class="lead">${escapeHtml(data.customerName || 'お客様')} 様</p>
  <p>ご旅行の確定日程表をご用意しました。日別行程、宿泊先、担当ガイド情報をご確認ください。</p>
  <div class="panel">
    <p class="panel-title">ご旅行情報</p>
    <table>${fieldRows([
        ['ツアー名', data.productName],
        ['旅行期間', data.travelDates],
        ['予約番号', data.reservationNumber || data.reservationId],
    ])}</table>
  </div>
  <div class="notice">
    <strong>ご出発前にご確認ください</strong>
    <ol class="steps">
      <li>集合時間、フライト情報、宿泊先に誤りがないかご確認ください。</li>
      <li>天候や道路状況により、現地で安全を優先して順序を調整する場合があります。</li>
      <li>変更希望やご不明点は、出発前に担当者へご連絡ください。</li>
    </ol>
  </div>
  ${cta('日程表を確認する', url)}
</div>
${footer()}`);
}

/** 예약에 딸린 메일 종류 → 실패 기록에 남길 이름 */
const RESERVATION_MAIL: Record<string, string> = {
    RESERVATION_REQUESTED: 'request', ITINERARY_READY: 'itinerary', CONTRACT_READY: 'contract', GUIDE_ASSIGNED: 'guide',
};

// How long after a booking / quote request its own confirmation mail may be requested.
const CONFIRMATION_WINDOW = '-30 minutes';

type Recipient = { to: string; data: Record<string, unknown> };

// Customer-triggered mails are rebuilt from the stored row, so the recipient and the
// contents are never taken from the request. Returns null when the caller has no
// matching booking / quote of their own.
async function reservationRecipient(db: any, userId: string, reservationDbId: unknown): Promise<Recipient | null> {
    if (typeof reservationDbId !== 'string' || !reservationDbId) return null;
    const row = await db.prepare(
        // A missing or unreadable timestamp must not cost the customer their confirmation.
        `SELECT * FROM reservations WHERE id = ? AND user_id = ?
         AND (datetime(created_at) IS NULL OR datetime(created_at) >= datetime('now', ?))`
    ).bind(reservationDbId, userId, CONFIRMATION_WINDOW).first();
    if (!row || !row.customer_email) return null;
    return {
        to: String(row.customer_email),
        data: {
            customerName: row.customer_name,
            productName: row.product_name,
            reservationId: row.reservation_number || `MN-${String(row.id).slice(0, 8).toUpperCase()}`,
            reservationDbId: row.id,
            depositAmount: Number(row.deposit_amount) || 0,
            localAmount: Number(row.balance_amount) || 0,
            customerPhone: row.customer_phone,
            userId,
        },
    };
}

async function quoteRecipient(db: any, to: unknown): Promise<Recipient | null> {
    if (typeof to !== 'string' || !to.trim()) return null;
    const row = await db.prepare(
        `SELECT * FROM quotes WHERE lower(email) = lower(?) AND datetime(created_at) >= datetime('now', ?)
         ORDER BY created_at DESC LIMIT 1`
    ).bind(to.trim(), CONFIRMATION_WINDOW).first();
    if (!row) return null;
    return {
        to: String(row.email),
        data: {
            customerName: row.name,
            productName: `モンゴルオーダーメイド旅行 (${row.period || '未定'})`,
            customerPhone: row.phone,
        },
    };
}

// POST /api/notifications/email
// - Admins: every template, any recipient (documents, estimates, guide assignment…).
// - Everyone else: only the confirmation of their own fresh booking (signed in) or
//   quote request (guests too), sent to the address stored with it.
app.post('/', async (c) => {
    try {
        const body = await c.req.json();
        const type = body.type;
        let to = body.to;
        let data = body.data && typeof body.data === 'object' ? body.data : {};

        const sessionUser = await getSessionUser(c);
        if (sessionUser?.role !== 'admin') {
            let recipient: Recipient | null = null;
            if (type === 'RESERVATION_REQUESTED') {
                if (!sessionUser) return c.json({ error: 'Unauthorized' }, 401);
                recipient = await reservationRecipient(c.env.DB, sessionUser.id, data.reservationDbId);
            } else if (type === 'QUOTE_RECEIVED') {
                recipient = await quoteRecipient(c.env.DB, to);
            } else {
                return sessionUser ? c.json({ error: 'Forbidden' }, 403) : c.json({ error: 'Unauthorized' }, 401);
            }
            if (!recipient) return c.json({ error: 'Forbidden' }, 403);
            to = recipient.to;
            data = recipient.data;
        }

        const apiKey = c.env.RESEND_API_KEY;

        // 이메일 키가 없어도 인앱 알림은 계속 생성해야 하므로 여기서 중단하지 않음
        if (!apiKey) {
            console.error('RESEND_API_KEY not set — skipping email, in-app notification만 생성');
        }

        let subject = '';
        let html = '';
        let adminSubject = '';
        let adminHtml = '';

        switch (type) {
            case 'RESERVATION_REQUESTED':
                subject = `【予約受付】${data.productName || 'モンゴル旅行'}のお申し込みありがとうございます | Milkyway Japan`;
                html = tplReservationRequested(data);
                adminSubject = `【新規予約】${data.customerName || 'お客様'} - ${data.productName || 'ツアー'}`;
                adminHtml = tplAdminNewReservation({ ...data, customerEmail: to });
                break;

            case 'PAYMENT_CONFIRMED':
                subject = `【ご入金確認】${data.productName || 'モンゴル旅行'}の予約金を確認しました | Milkyway Japan`;
                html = tplPaymentConfirmed(data);
                break;

            case 'QUOTE_RECEIVED':
                subject = '【見積り受付】ご相談ありがとうございます | Milkyway Japan';
                html = tplQuoteReceived(data);
                adminSubject = `【新規見積り】${data.customerName || 'お客様'}`;
                adminHtml = tplAdminNewQuote({ ...data, customerEmail: to });
                break;

            case 'GUIDE_ASSIGNED':
                subject = `【${data.guideName ? '担当ガイド決定' : '宿泊先のご案内'}】${data.productName || 'ご旅行'}の現地手配情報 | Milkyway Japan`;
                html = tplGuideAssigned(data);
                break;

            case 'ESTIMATE_COMPLETED':
                subject = '【お見積り完成】モンゴル旅行プランをご確認ください | Milkyway Japan';
                html = tplEstimateCompleted(data);
                break;

            case 'ITINERARY_READY':
                subject = `【確定日程表】${data.productName || 'ご旅行'}のご案内 | Milkyway Japan`;
                html = tplItineraryReady(data);
                break;

            case 'CONTRACT_READY':
                subject = `【海外旅行契約書】${data.productName || 'ご旅行'}のご案内 | Milkyway Japan`;
                html = tplContractReady(data);
                break;

            default:
                return c.json({ error: `Unknown email type: ${type}` }, 400);
        }

        // 메일이 실제로 나갔는지 — 실패해도 인앱 알림은 만들고, 결과만 정확히 알려 준다
        let emailed = false;
        let emailError = '';
        if (apiKey) {
            try {
                await sendEmail(apiKey, to, subject, html);
                emailed = true;
            } catch (mailErr: any) {
                emailError = String(mailErr?.message || mailErr).slice(0, 300);
                console.error('Email send failed (continuing to create in-app notification):', mailErr);
            }
        } else {
            emailError = 'RESEND_API_KEY not set';
        }

        // 예약 메일이 나가지 않았으면 그 예약의 처리 이력에 남긴다 — 관리자가 보고 다시 보낼 수 있게
        let history: unknown;
        const mailKind = RESERVATION_MAIL[type];
        if (!emailed && mailKind && data.reservationDbId && c.env.DB) {
            const reservationDbId = String(data.reservationDbId);
            await recordCustomerMailFailure(c.env.DB, reservationDbId, mailKind, emailError);
            if (sessionUser?.role === 'admin') history = await readReservationHistory(c.env.DB, reservationDbId).catch(() => undefined);
        }

        // 견적 메일 — 실제로 나갔을 때만 견적을 「발송됨」으로 바꾼다 (이 종류는 관리자만 보낼 수 있다)
        let quoteStatus: string | null = null;
        if (type === 'ESTIMATE_COMPLETED' && data.quoteId) {
            try {
                quoteStatus = await recordQuoteMailResult(c.env.DB, String(data.quoteId), emailed, emailError);
            } catch (recordErr) {
                console.error('Quote send result was not recorded:', recordErr);
            }
        }

        const targetUserId = data.userId || data.user_id;
        // 견적은 메일이 나가지 않았으면 아직 보내지 않은 상태라 「お見積りが完成しました」 알림도 만들지 않는다
        if (targetUserId && c.env.DB && (type !== 'ESTIMATE_COMPLETED' || emailed)) {
            const inAppTitle = subject.replace(/\s*\|\s*Milkyway Japan\s*$/, '');
            const inAppMessage =
                type === 'ITINERARY_READY' ? '確定日程表をご用意しました。内容をご確認ください。' :
                type === 'CONTRACT_READY' ? '海外旅行契約書をご用意しました。内容をご確認ください。' :
                type === 'GUIDE_ASSIGNED' ? (data.guideName ? '担当ガイドと現地手配情報をご案内しました。' : '宿泊先をご案内しました。') :
                type === 'RESERVATION_REQUESTED' ? 'ご予約リクエストを受け付けました。' :
                type === 'PAYMENT_CONFIRMED' ? 'ご予約金のご入金を確認しました。現地手配を進めます。' :
                type === 'QUOTE_RECEIVED' ? 'お見積りリクエストを受け付けました。' :
                type === 'ESTIMATE_COMPLETED' ? 'お見積りが完成しました。内容をご確認ください。' : '';
            const link =
                type === 'ITINERARY_READY' ? (data.reservationDbId ? `/mypage/reservations/${data.reservationDbId}` : `/documents/itinerary/${data.reservationId || ''}`) :
                type === 'CONTRACT_READY' ? (data.reservationDbId ? `/mypage/reservations/${data.reservationDbId}` : `/documents/contract/${data.reservationId || ''}`) :
                type === 'ESTIMATE_COMPLETED' ? `/estimate/${data.quoteId || data.reservationId || ''}` :
                type === 'GUIDE_ASSIGNED' || type === 'RESERVATION_REQUESTED' || type === 'PAYMENT_CONFIRMED' ? (data.reservationDbId ? `/mypage/reservations/${data.reservationDbId}` : '/mypage/reservations') :
                type === 'QUOTE_RECEIVED' ? '/mypage/estimates' : undefined;

            await createNotification(c.env.DB, {
                userId: targetUserId,
                type: 'reservation',
                title: inAppTitle,
                message: inAppMessage,
                link,
            });
        }

        // 관리자 알림 — 받는 주소는 adminMail.ts, 실패하면 관리자 대시보드에 기록이 남는다
        if (adminSubject && adminHtml) {
            await sendAdminEmail(c.env, type === 'QUOTE_RECEIVED' ? '새 견적 요청' : '새 예약', adminSubject, adminHtml);
        }

        return c.json({ success: true, emailed, emailError: emailError || undefined, quoteStatus: quoteStatus || undefined, history });
    } catch (e: any) {
        console.error('Email send error:', e);
        return c.json({ error: e.message || 'Failed to send email' }, 500);
    }
});

export default app;

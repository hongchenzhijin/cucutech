// Localhost only (#/mock, #/mock?brand=samsung): every drawn-screen layout in every brand look, for tuning the styles in
// styles.css against a real phone, plus a box to paste a "screen" JSON from the AI and see it drawn.
import { useState } from "react";
import type { BrandId, Gesture, Lang } from "../shared/types.ts";
import { parseScreen } from "../shared/mockScreen.ts";
import { MockPhone } from "../components/MockPhone.tsx";
import { go, useApp, useRoute } from "../lib/app.tsx";

type Sample = { name: string; gesture: Gesture; screen: unknown };

function samples(lang: Lang): Sample[] {
  const zh = lang === "zh";
  const l = (z: string, e: string) => (zh ? z : e);
  return [
    {
      name: "list · Settings",
      gesture: "tap",
      screen: {
        layout: "list", title: l("设置", "Settings"), bar: [{ icon: "search", label: l("搜索", "Search") }],
        items: [
          { label: "WLAN", icon: "wifi", detail: l("已连接", "Connected") },
          { label: l("蓝牙", "Bluetooth"), icon: "bluetooth" },
          { label: l("移动网络", "Mobile network"), icon: "data" },
          { label: l("显示和亮度", "Display & brightness"), icon: "display" },
          { label: l("声音和振动", "Sounds & vibration"), icon: "sound" },
          { label: l("存储", "Storage"), icon: "storage" },
        ],
        target: { area: "items", index: 3 },
      },
    },
    {
      name: "list · toggles",
      gesture: "tap",
      screen: {
        layout: "list", title: l("显示和亮度", "Display & brightness"),
        items: [
          { label: l("深色模式", "Dark mode"), toggle: false },
          { label: l("护眼模式", "Eye comfort"), toggle: true },
          { label: l("文字和显示大小", "Text and display size") },
          { label: l("屏幕分辨率", "Screen resolution"), detail: l("智能", "Smart") },
        ],
        target: { area: "items", index: 2 },
      },
    },
    {
      name: "app · chat held down",
      gesture: "tap",
      screen: {
        layout: "app", title: "WhatsApp",
        bar: [{ icon: "pin", label: l("置顶", "Pin") }, { icon: "delete", label: l("删除", "Delete") }, { icon: "more", label: l("更多", "More") }],
        items: [
          { label: l("阿明", "Ahmad"), detail: l("好的，明天见", "OK, see you tomorrow"), selected: true },
          { label: l("家人群", "Family"), icon: "group", detail: l("照片", "Photo") },
          { label: l("小美", "Mei"), detail: l("吃饭了吗？", "Have you eaten?") },
        ],
        target: { area: "bar", index: 1 },
      },
    },
    {
      name: "dialog",
      gesture: "tap",
      screen: {
        layout: "dialog", title: l("删除这个聊天？", "Delete this chat?"),
        message: l("聊天里的信息会删掉。", "The messages in it will be deleted."),
        items: [{ label: l("取消", "Cancel") }, { label: l("删除", "Delete") }],
        target: { area: "items", index: 1 },
      },
    },
    {
      name: "home",
      gesture: "tap",
      screen: {
        layout: "home",
        items: [
          { label: l("电话", "Phone"), icon: "call" },
          { label: l("信息", "Messages"), icon: "message" },
          { label: l("相机", "Camera"), icon: "camera" },
          { label: l("图库", "Gallery"), icon: "gallery" },
          { label: "WhatsApp", icon: "message" },
          { label: "YouTube", icon: "play" },
          { label: l("时钟", "Clock"), icon: "clock" },
          { label: l("设置", "Settings"), icon: "settings" },
          { label: l("日历", "Calendar"), icon: "calendar" },
        ],
        target: { area: "items", index: 7 },
      },
    },
    {
      name: "home · app icons",
      gesture: "tap",
      screen: {
        layout: "home",
        items: (["youtube", "whatsapp", "telegram", "facebook", "shopee", "grab", "tiktok", "wechat"] as const).map((a) => ({
          label: { youtube: "YouTube", whatsapp: "WhatsApp", telegram: "Telegram", facebook: "Facebook", shopee: "Shopee", grab: "Grab", tiktok: "TikTok", wechat: l("微信", "WeChat") }[a],
          app: a,
        })),
        target: { area: "items", index: 0 },
      },
    },
    {
      name: "app · youtube",
      gesture: "tap",
      screen: {
        layout: "app", app: "youtube",
        bar: [{ icon: "search", label: l("搜索", "Search") }, { icon: "more", label: l("更多", "More") }],
        items: [
          { label: l("Python 入门课", "Python for beginners"), detail: l("编程频道", "Code Channel") },
          { label: l("家常菜做法", "Easy home cooking"), detail: l("厨房", "Kitchen") },
        ],
        tabs: [{ icon: "home", label: l("首页", "Home") }, { icon: "play", label: "Shorts" }, { icon: "add", label: l("创建", "Create") }, { icon: "group", label: l("订阅", "Subscriptions") }, { icon: "person", label: l("我", "You") }],
        target: { area: "bar", index: 0 },
      },
    },
    {
      name: "app · youtube search typed",
      gesture: "tap",
      screen: {
        layout: "app", app: "youtube", search: l("python 课程", "python course"),
        items: [{ label: l("python 课程 初学者", "python course for beginners") }, { label: l("python 课程 中文", "python course full") }, { label: l("python 课程 免费", "python course free") }],
        target: { area: "items", index: 0 },
      },
    },
    {
      name: "app · whatsapp",
      gesture: "tap",
      screen: {
        layout: "app", app: "whatsapp", bar: [{ icon: "camera", label: l("相机", "Camera") }, { icon: "more", label: l("更多", "More") }],
        items: [{ label: l("家人群", "Family"), icon: "group", detail: l("照片", "Photo") }, { label: l("阿明", "Ahmad"), detail: l("好的，明天见", "OK, see you") }, { label: l("小美", "Mei"), detail: l("吃饭了吗？", "Have you eaten?") }],
        tabs: [{ icon: "message", label: l("对话", "Chats") }, { icon: "rotate", label: l("动态", "Updates") }, { icon: "group", label: l("社群", "Communities") }, { icon: "call", label: l("通话", "Calls") }],
        target: { area: "tabs", index: 3 },
      },
    },
    {
      name: "app · telegram",
      gesture: "tap",
      screen: {
        layout: "app", app: "telegram", bar: [{ icon: "search", label: l("搜索", "Search") }],
        items: [{ label: l("老同学", "Old friends"), icon: "group", detail: l("早安", "Good morning") }, { label: l("阿明", "Ahmad"), detail: l("收到", "Got it") }],
        tabs: [{ icon: "message", label: l("聊天", "Chats") }, { icon: "contacts", label: l("联系人", "Contacts") }, { icon: "settings", label: l("设置", "Settings") }],
        target: { area: "items", index: 0 },
      },
    },
    {
      name: "app · facebook",
      gesture: "tap",
      screen: {
        layout: "app", app: "facebook", bar: [{ icon: "add", label: l("发布", "Create") }, { icon: "search", label: l("搜索", "Search") }, { icon: "message", label: "Messenger" }],
        items: [{ label: l("美食分享", "Food Lovers"), detail: l("2 小时", "2 h") }],
        tabs: [{ icon: "home", label: l("首页", "Home") }, { icon: "play", label: l("视频", "Video") }, { icon: "group", label: l("朋友", "Friends") }, { icon: "store", label: "Marketplace" }, { icon: "menu", label: l("菜单", "Menu") }],
        target: { area: "bar", index: 1 },
      },
    },
    {
      name: "app · facebook friends page",
      gesture: "tap",
      screen: {
        layout: "app", app: "facebook", title: l("朋友", "Friends"),
        items: [{ label: l("阿明", "Ahmad"), detail: l("到了新地方", "is at a new place") }, { label: l("小美", "Mei"), detail: l("分享了照片", "shared a photo") }],
        tabs: [{ icon: "home", label: l("首页", "Home") }, { icon: "play", label: l("视频", "Video") }, { icon: "group", label: l("朋友", "Friends") }, { icon: "store", label: "Marketplace" }, { icon: "menu", label: l("菜单", "Menu") }],
        target: { area: "items", index: 0 },
      },
    },
    {
      name: "app · shopee",
      gesture: "type",
      screen: {
        layout: "app", app: "shopee", search: "", title: l("搜索商品", "Search Shopee"), bar: [{ icon: "cart", label: l("购物车", "Cart") }],
        items: [{ label: l("保温杯", "Flask"), detail: "RM12.90" }, { label: l("老花镜", "Reading glasses"), detail: "RM9.50" }],
        tabs: [{ icon: "home", label: l("首页", "Home") }, { icon: "play", label: "Live" }, { icon: "notifications", label: l("通知", "Notifications") }, { icon: "person", label: l("我", "Me") }],
        target: { area: "search", index: 0 },
      },
    },
    {
      name: "app · grab",
      gesture: "tap",
      screen: {
        layout: "app", app: "grab", search: "", title: l("搜索地点", "Search places"),
        items: [
          { label: l("叫车", "Car"), icon: "car" }, { label: l("超市", "Mart"), icon: "cart" }, { label: l("美食", "Food"), icon: "store" },
          { label: l("快递", "Express"), icon: "download" }, { label: l("商城", "Mall"), icon: "store" }, { label: l("地图", "Map"), icon: "location" },
        ],
        tabs: [{ icon: "home", label: l("首页", "Home") }, { icon: "compass", label: "Moments" }, { icon: "scan", label: l("扫码", "Scan") }, { icon: "clock", label: l("活动", "Activity") }, { icon: "message", label: l("信息", "Messages") }],
        target: { area: "items", index: 0 },
      },
    },
    {
      name: "app · grab where to (list)",
      gesture: "type",
      screen: {
        layout: "app", app: "grab", view: "list", search: "", title: l("要去哪里？", "Where to?"),
        items: [
          { label: l("中央车站", "KL Sentral"), detail: l("吉隆坡 50470", "Jalan Stesen Sentral, 50470 Kuala Lumpur") },
          { label: l("中央医院", "Hospital Kuala Lumpur"), icon: "location", detail: l("巴转路", "Jalan Pahang, 50586 Kuala Lumpur") },
          { label: l("谷中城", "Mid Valley Megamall"), detail: l("灵吉菩提", "Lingkaran Syed Putra, 59200 Kuala Lumpur") },
        ],
        target: { area: "search", index: 0 },
      },
    },
    {
      name: "app · grab pickup (map)",
      gesture: "tap",
      screen: {
        layout: "app", app: "grab", view: "map", search: "", title: l("在哪里上车？", "Pick up at?"),
        items: [{ label: l("家", "Home"), icon: "home", detail: "0.0km" }, { label: l("巴士站", "Bus stop"), icon: "location", detail: "120m" }],
        button: l("选这个上车点", "Choose this pickup"),
        target: { area: "button", index: 0 },
      },
    },
    {
      name: "app · grab ride type (map)",
      gesture: "tap",
      screen: {
        layout: "app", app: "grab", view: "map",
        items: [
          { label: "Standard", icon: "car", detail: l("6 分钟到 · 4 人", "6 mins away · 4 seats"), selected: true },
          { label: "Executive", icon: "car", detail: l("9 分钟到 · 6 人", "9 mins away · 6 seats") },
          { label: "Standard Plus", icon: "car", detail: l("9 分钟到 · 4 人", "9 mins away · 4 seats") },
        ],
        button: l("预订 Standard", "Book Standard"),
        target: { area: "button", index: 0 },
      },
    },
    {
      name: "app · tiktok",
      gesture: "tap",
      screen: {
        layout: "app", app: "tiktok", title: l("推荐", "For You"), bar: [{ icon: "search", label: l("搜索", "Search") }],
        items: [{ label: "12K", icon: "like" }, { label: "340", icon: "message" }, { label: l("收藏", "Save"), icon: "star" }, { label: l("分享", "Share"), icon: "share" }],
        tabs: [{ icon: "home", label: l("首页", "Home") }, { icon: "group", label: l("朋友", "Friends") }, { icon: "add", label: l("发布", "Post") }, { icon: "message", label: l("消息", "Inbox") }, { icon: "person", label: l("我", "Profile") }],
        target: { area: "items", index: 3 },
      },
    },
    {
      name: "app · wechat",
      gesture: "tap",
      screen: {
        layout: "app", app: "wechat", title: l("微信", "WeChat"), bar: [{ icon: "search", label: l("搜索", "Search") }, { icon: "add", label: l("更多", "More") }],
        items: [{ label: l("家人群", "Family"), icon: "group", detail: l("[语音]", "[Voice]") }, { label: l("阿明", "Ahmad"), detail: l("好的", "OK") }],
        tabs: [{ icon: "message", label: l("微信", "Chats") }, { icon: "contacts", label: l("通讯录", "Contacts") }, { icon: "compass", label: l("发现", "Discover") }, { icon: "person", label: l("我", "Me") }],
        target: { area: "items", index: 0 },
      },
    },
    {
      name: "quick · long press",
      gesture: "long_press",
      screen: {
        layout: "quick",
        items: [
          { label: "WLAN", icon: "wifi", toggle: true },
          { label: l("蓝牙", "Bluetooth"), icon: "bluetooth", toggle: false },
          { label: l("手电筒", "Torch"), icon: "flashlight", toggle: false },
          { label: l("飞行模式", "Airplane"), icon: "airplane", toggle: false },
          { label: l("自动旋转", "Auto-rotate"), icon: "rotate", toggle: true },
          { label: l("位置信息", "Location"), icon: "location", toggle: true },
        ],
        target: { area: "items", index: 0 },
      },
    },
  ];
}

const BRANDS: BrandId[] = ["honor", "samsung", "xiaomi", "other"];

export function MockPreview() {
  const { lang, profile } = useApp();
  const fromUrl = useRoute().params.get("brand") as BrandId | null;
  const [brand, setBrand] = useState<BrandId>(fromUrl ?? profile?.phone.brand ?? "honor");
  const [model, setModel] = useState(profile?.phone.model ?? "");
  const [pasted, setPasted] = useState("");
  const phone = { brand, model: model || undefined };

  let custom: ReturnType<typeof parseScreen> | null = null;
  let error = "";
  if (pasted.trim()) {
    try {
      custom = parseScreen(JSON.parse(pasted)) ?? null;
      if (!custom) error = "parseScreen rejected it (unknown layout, bad item, or target out of range)";
    } catch {
      error = "not valid JSON";
    }
  }

  return (
    <main className="page mock-preview">
      <div className="guide-top">
        <button className="btn btn-ghost" onClick={() => go("#/")}>
          ← Home
        </button>
      </div>
      <h1>Drawn screens (dev only)</h1>
      <div className="chips">
        {BRANDS.map((b) => (
          <button key={b} className="chip" aria-pressed={brand === b} onClick={() => setBrand(b)}>
            {b}
          </button>
        ))}
      </div>
      <label className="field">
        <span className="field-label">Model</span>
        <input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Honor X9d, Galaxy A16…" />
      </label>
      <label className="field">
        <span className="field-label">Paste a "screen" JSON from the AI</span>
        <textarea className="input" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} />
        {error && <span className="note">{error}</span>}
      </label>
      <div className="mock-preview-grid">
        {custom && <MockPhone screen={custom} phone={phone} />}
        {samples(lang).map((s) => {
          const screen = parseScreen(s.screen);
          return (
            <section key={s.name} className="stack" data-sample={s.name}>
              <h2 className="muted">{s.name}</h2>
              {screen ? <MockPhone screen={screen} phone={phone} gesture={s.gesture} /> : <p className="note">sample rejected by parseScreen</p>}
            </section>
          );
        })}
      </div>
    </main>
  );
}

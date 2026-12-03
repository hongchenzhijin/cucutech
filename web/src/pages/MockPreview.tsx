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

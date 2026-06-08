"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import io from "socket.io-client";

interface Message {
  message: string;
  author: string;
  date: string;
  sticker?: string;
}

const STICKERS = [
  "😂","😍","🥰","😎","🤩","😭","🤣","😅","🥹","😤",
  "🙃","😏","🤔","😴","🤯","🥳","😱","🤗","🫡","😈",
  "👍","👎","❤️","🔥","💀","✨","🎉","💯","🫶","👏",
  "🐶","🐱","🐸","🦊","🐼","🦄","🐙","🦋","🌸","🍕",
];

const WALLPAPERS = [
  { id: "dark",    label: "Escuro clássico",   value: "#0b1014",                                                                                 preview: "#0b1014" },
  { id: "night",   label: "Meia-noite",         value: "#0d0d1a",                                                                                 preview: "#0d0d1a" },
  { id: "forest",  label: "Floresta",           value: "linear-gradient(160deg,#0f2027,#203a43,#2c5364)",                                         preview: "#1a3040" },
  { id: "dusk",    label: "Entardecer",         value: "linear-gradient(160deg,#1a0533,#3d1452,#7b2d8b)",                                         preview: "#4a1a6a" },
  { id: "ocean",   label: "Oceano",             value: "linear-gradient(160deg,#020024,#090979,#00d4ff)",                                         preview: "#090979" },
  { id: "ember",   label: "Brasa",              value: "linear-gradient(160deg,#1a0000,#4a0000,#8b1a00)",                                         preview: "#4a0000" },
  { id: "dots",    label: "Pontos",             value: "radial-gradient(circle,#1e2d3a 1px,transparent 1px)",                                     preview: "#111b21", pattern: true },
  { id: "grid",    label: "Grade",              value: "linear-gradient(rgba(255,255,255,.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.03) 1px,transparent 1px)", preview: "#111b21", pattern: true },
  { id: "sand",    label: "Areia",              value: "linear-gradient(160deg,#3d2b1f,#6b4226,#8b6343)",                                         preview: "#6b4226" },
  { id: "aurora",  label: "Aurora",             value: "linear-gradient(160deg,#001a10,#00381e,#005c32,#003820,#001a10)",                         preview: "#002e1a" },
];

const BUBBLE_THEMES = [
  { id: "whatsapp", label: "WhatsApp",    myColor: "#005c4b",  theirColor: "#202c33" },
  { id: "blue",     label: "Azul",        myColor: "#0063b2",  theirColor: "#1e2d3d" },
  { id: "purple",   label: "Roxo",        myColor: "#5c2d8b",  theirColor: "#2a1a3e" },
  { id: "rose",     label: "Rosa",        myColor: "#8b1a4a",  theirColor: "#2d1a25" },
  { id: "amber",    label: "Âmbar",       myColor: "#7a4a00",  theirColor: "#2d2010" },
  { id: "teal",     label: "Teal",        myColor: "#006060",  theirColor: "#0d2929" },
  { id: "glass",    label: "Vidro",       myColor: "rgba(255,255,255,.13)", theirColor: "rgba(255,255,255,.07)" },
];

const FONTS = [
  { id: "segoe",   label: "Padrão",       value: "'Segoe UI', sans-serif" },
  { id: "mono",    label: "Mono",         value: "'Courier New', monospace" },
  { id: "rounded", label: "Rounded",      value: "'Trebuchet MS', sans-serif" },
  { id: "serif",   label: "Serifado",     value: "Georgia, serif" },
  { id: "comic",   label: "Casual",       value: "'Comic Sans MS', cursive" },
];

function authorColor(name: string) {
  const colors = ["#f28b82","#fbbc04","#34a853","#4fc3f7","#cc99ff","#f48fb1","#80cbc4","#ffb74d"];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return colors[Math.abs(h) % colors.length];
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function getBgStyle(wallId: string) {
  const w = WALLPAPERS.find(x => x.id === wallId)!;
  if (w.pattern) {
    return { backgroundColor: w.preview, backgroundImage: w.value, backgroundSize: w.id === "dots" ? "20px 20px" : "30px 30px" };
  }
  if (w.value.startsWith("linear") || w.value.startsWith("radial")) return { background: w.value };
  return { background: w.value };
}

export default function Home() {
  const socketRef = useRef(io("http://localhost:8080/", { autoConnect: false }));
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const groupNameInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [author, setAuthor] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showStickers, setShowStickers] = useState(false);

  // Group state
  const [groupName, setGroupName] = useState("Chat");
  const [editingGroupName, setEditingGroupName] = useState(false);
  const [tempGroupName, setTempGroupName] = useState("Chat");
  const [groupPhoto, setGroupPhoto] = useState<string | null>(null);

  // Theme state
  const [wallpaper, setWallpaper] = useState("dark");
  const [bubbleTheme, setBubbleTheme] = useState("whatsapp");
  const [fontId, setFontId] = useState("segoe");

  const currentBubble = BUBBLE_THEMES.find(b => b.id === bubbleTheme)!;
  const currentFont   = FONTS.find(f => f.id === fontId)!;
  const bgStyle       = getBgStyle(wallpaper);

  useEffect(() => {
    const socket = socketRef.current;
    socket.connect();
    socket.on("connect", () => {
      socket.on("message", (data: Message) => {
        setMessages(prev => [...prev, data]);
      });
    });
    return () => { socket.disconnect(); };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus group name input when entering edit mode
  useEffect(() => {
    if (editingGroupName) {
      groupNameInputRef.current?.focus();
      groupNameInputRef.current?.select();
    }
  }, [editingGroupName]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newMessage.trim() || !author.trim() || sending) return;
    setSending(true);
    fetch("http://localhost:8080/message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: newMessage, author, date: new Date().toISOString() }),
    }).catch(() => alert("Erro ao enviar mensagem")).finally(() => setSending(false));
    setNewMessage("");
    inputRef.current?.focus();
  }

  function handleSendSticker(sticker: string) {
    if (!author.trim() || sending) return;
    setSending(true);
    fetch("http://localhost:8080/message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: sticker, author, date: new Date().toISOString(), sticker: sticker }),
    }).catch(() => alert("Erro ao enviar figurinha")).finally(() => setSending(false));
    setShowStickers(false);
  }

  function handleGroupNameSave() {
    if (tempGroupName.trim()) setGroupName(tempGroupName.trim());
    else setTempGroupName(groupName);
    setEditingGroupName(false);
  }

  function handleGroupNameKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") handleGroupNameSave();
    if (e.key === "Escape") { setTempGroupName(groupName); setEditingGroupName(false); }
  }

  function handleGroupPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setGroupPhoto(ev.target?.result as string);
    reader.readAsDataURL(file);
    // reset so same file can be re-selected
    e.target.value = "";
  }

  const myName = author.trim();

  return (
    <main style={{ width: "100vw", height: "100dvh", display: "flex", flexDirection: "column", fontFamily: currentFont.value, overflow: "hidden", position: "relative", color: "#e9edef" }}>

      {/* ── HEADER ── */}
      <header style={{ background: "rgba(18,27,33,.97)", backdropFilter: "blur(12px)", padding: "10px 16px", display: "flex", alignItems: "center", gap: 12, boxShadow: "0 2px 8px rgba(0,0,0,.5)", zIndex: 20, flexShrink: 0, borderBottom: "1px solid rgba(255,255,255,.06)" }}>

        {/* Avatar do grupo — clicável para trocar foto */}
        <div
          onClick={() => photoInputRef.current?.click()}
          title="Trocar foto do grupo"
          style={{ width: 40, height: 40, borderRadius: "50%", background: groupPhoto ? "transparent" : "linear-gradient(135deg,#00a884,#005c4b)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 0 0 2px rgba(0,168,132,.3)", cursor: "pointer", overflow: "hidden", position: "relative" }}>
          {groupPhoto
            ? <img src={groupPhoto} alt="foto do grupo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : <svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
          }
          {/* overlay de câmera no hover — feito via inline, sem CSS class */}
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.45)", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0, transition: "opacity .2s" }}
            onMouseEnter={e => (e.currentTarget.style.opacity = "1")}
            onMouseLeave={e => (e.currentTarget.style.opacity = "0")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M12 15.2A3.2 3.2 0 1 0 12 8.8a3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>
          </div>
        </div>

        {/* Input hidden para upload de foto */}
        <input ref={photoInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleGroupPhotoChange} />

        {/* Nome do grupo — clicável para editar */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {editingGroupName ? (
            <input
              ref={groupNameInputRef}
              value={tempGroupName}
              onChange={e => setTempGroupName(e.target.value)}
              onBlur={handleGroupNameSave}
              onKeyDown={handleGroupNameKeyDown}
              maxLength={40}
              style={{ background: "rgba(255,255,255,.1)", border: "1px solid rgba(0,168,132,.5)", outline: "none", borderRadius: 8, padding: "3px 10px", color: "#e9edef", fontSize: 16, fontWeight: 700, width: "100%", maxWidth: 220, fontFamily: "inherit" }}
            />
          ) : (
            <div
              onClick={() => { setTempGroupName(groupName); setEditingGroupName(true); }}
              title="Clique para renomear o grupo"
              style={{ fontWeight: 700, fontSize: 16, letterSpacing: ".2px", cursor: "pointer", display: "flex", alignItems: "center", gap: 5, width: "fit-content", maxWidth: "100%" }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{groupName}</span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="rgba(255,255,255,.4)" style={{ flexShrink: 0 }}><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
            </div>
          )}
          <div style={{ fontSize: 12, color: "#8696a0" }}>
            {messages.length > 0 ? `${messages.length} mensagem${messages.length !== 1 ? "s" : ""}` : "online"}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "#8696a0" }}>Você:</span>
          <input
            style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.1)", outline: "none", borderRadius: 20, padding: "5px 14px", color: "#e9edef", fontSize: 13, width: 120, fontFamily: "inherit" }}
            placeholder="Seu nome"
            value={author}
            onChange={e => setAuthor(e.target.value)}
          />

          <button
            onClick={() => setShowCustomizer(v => !v)}
            title="Personalizar"
            style={{ width: 36, height: 36, borderRadius: "50%", background: showCustomizer ? "rgba(0,168,132,.25)" : "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.12)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: showCustomizer ? "#00a884" : "#8696a0", transition: "all .2s", flexShrink: 0 }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>
          </button>
        </div>
      </header>

      {/* ── CUSTOMIZER PANEL ── */}
      {showCustomizer && (
        <div
          onClick={e => { if (e.target === e.currentTarget) setShowCustomizer(false); }}
          style={{ position: "absolute", inset: 0, zIndex: 100, background: "rgba(0,0,0,.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "flex-end", justifyContent: "center", animation: "fadeIn .2s ease" }}>
          <div style={{ background: "#1a2428", borderRadius: "20px 20px 0 0", width: "100%", maxWidth: 600, maxHeight: "82dvh", overflowY: "auto", padding: "0 0 24px", boxShadow: "0 -8px 40px rgba(0,0,0,.6)" }}>
            <div style={{ display: "flex", justifyContent: "center", padding: "14px 0 8px" }}>
              <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,.2)" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 20px 16px" }}>
              <span style={{ fontSize: 17, fontWeight: 700 }}>✦ Personalizar</span>
              <button onClick={() => setShowCustomizer(false)} style={{ background: "rgba(255,255,255,.08)", border: "none", borderRadius: "50%", width: 30, height: 30, cursor: "pointer", color: "#8696a0", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
            </div>

            <Section title="🖼 Fundo">
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", padding: "0 20px" }}>
                {WALLPAPERS.map(w => (
                  <button key={w.id} onClick={() => setWallpaper(w.id)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                    <div style={{ width: 48, height: 48, borderRadius: 12, background: w.preview, border: wallpaper === w.id ? "2.5px solid #00a884" : "2.5px solid rgba(255,255,255,.1)", boxShadow: wallpaper === w.id ? "0 0 10px rgba(0,168,132,.4)" : "none", transition: "all .2s", overflow: "hidden", position: "relative" }}>
                      {wallpaper === w.id && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,168,132,.3)", fontSize: 18 }}>✓</div>}
                    </div>
                    <span style={{ fontSize: 10, color: "#8696a0", textAlign: "center", maxWidth: 52 }}>{w.label}</span>
                  </button>
                ))}
              </div>
            </Section>

            <Section title="💬 Cor dos balões">
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", padding: "0 20px" }}>
                {BUBBLE_THEMES.map(b => (
                  <button key={b.id} onClick={() => setBubbleTheme(b.id)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                    <div style={{ width: 48, height: 48, borderRadius: 12, background: b.myColor, border: bubbleTheme === b.id ? "2.5px solid #00a884" : "2.5px solid rgba(255,255,255,.1)", boxShadow: bubbleTheme === b.id ? "0 0 10px rgba(0,168,132,.4)" : "none", transition: "all .2s", position: "relative" }}>
                      {bubbleTheme === b.id && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>✓</div>}
                    </div>
                    <span style={{ fontSize: 10, color: "#8696a0" }}>{b.label}</span>
                  </button>
                ))}
              </div>
            </Section>

            <Section title="✏️ Fonte">
              <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "0 20px" }}>
                {FONTS.map(f => (
                  <button key={f.id} onClick={() => setFontId(f.id)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: fontId === f.id ? "rgba(0,168,132,.15)" : "rgba(255,255,255,.04)", border: fontId === f.id ? "1px solid rgba(0,168,132,.4)" : "1px solid rgba(255,255,255,.07)", borderRadius: 12, padding: "12px 16px", cursor: "pointer", transition: "all .2s" }}>
                    <span style={{ fontFamily: f.value, fontSize: 16, color: "#e9edef" }}>Olá, mundo! 😊</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: fontId === f.id ? "#00a884" : "#8696a0" }}>
                      {f.label}
                      {fontId === f.id && <span style={{ fontSize: 14 }}>✓</span>}
                    </span>
                  </button>
                ))}
              </div>
            </Section>
          </div>
        </div>
      )}

      {/* ── MESSAGES ── */}
      <div style={{ flex: 1, overflowY: "auto", padding: "12px 5%", display: "flex", flexDirection: "column", gap: 2, ...bgStyle }}
        onClick={() => setShowStickers(false)}>

        {messages.length === 0 && (
          <div style={{ margin: "auto", textAlign: "center", color: "#8696a0", fontSize: 14, padding: 24, background: "rgba(0,0,0,.35)", backdropFilter: "blur(8px)", borderRadius: 16, maxWidth: 280, border: "1px solid rgba(255,255,255,.07)" }}>
            <div style={{ fontSize: 36, marginBottom: 8 }}>💬</div>
            Nenhuma mensagem ainda.<br />Comece a conversa!
          </div>
        )}

        {messages.map((msg, i) => {
          const isMe = myName && msg.author === myName;
          const showAuthor = !isMe && (i === 0 || messages[i - 1].author !== msg.author);
          const myBg   = currentBubble.myColor;
          const theirBg = currentBubble.theirColor;
          const isSticker = !!msg.sticker;

          return (
            <div key={i} style={{ display: "flex", justifyContent: isMe ? "flex-end" : "flex-start", marginBottom: 2, animation: "popIn .18s cubic-bezier(.34,1.56,.64,1)" }}>
              {isSticker ? (
                /* Sticker — sem balão, só o emoji grande */
                <div style={{ maxWidth: "60%", padding: "4px 8px", textAlign: isMe ? "right" : "left" }}>
                  {showAuthor && (
                    <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 3, color: authorColor(msg.author) }}>{msg.author}</div>
                  )}
                  <span style={{ fontSize: 52, lineHeight: 1, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.4))" }}>{msg.message}</span>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,.4)", marginTop: 2, textAlign: isMe ? "right" : "left" }}>
                    {formatTime(msg.date)}
                  </div>
                </div>
              ) : (
                <div style={{ maxWidth: "72%", minWidth: 80, background: isMe ? myBg : theirBg, borderRadius: isMe ? "14px 2px 14px 14px" : "2px 14px 14px 14px", padding: "7px 11px 9px 11px", position: "relative", boxShadow: "0 2px 6px rgba(0,0,0,.35)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,.06)" }}>
                  {showAuthor && (
                    <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 3, color: authorColor(msg.author) }}>{msg.author}</div>
                  )}
                  <div style={{ fontSize: 14.5, lineHeight: 1.48, wordBreak: "break-word" }}>{msg.message}</div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,.45)", textAlign: "right", marginTop: 4, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 3 }}>
                    {formatTime(msg.date)}
                    {isMe && (
                      <svg width="14" height="14" viewBox="0 0 16 11" fill="#53bdeb"><path d="M11.071.653a.75.75 0 0 0-1.06 0L4.5 6.164 2.989 4.653a.75.75 0 0 0-1.06 1.06l2.04 2.041a.75.75 0 0 0 1.06 0l6.042-6.041a.75.75 0 0 0 0-1.06zM15.07.653a.75.75 0 0 0-1.06 0L8.5 6.164l-.53-.53a.75.75 0 0 0-1.06 1.06l1.06 1.06a.75.75 0 0 0 1.06 0l6.041-6.041a.75.75 0 0 0 0-1.06z"/></svg>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* ── STICKER PICKER ── */}
      {showStickers && (
        <div style={{ position: "absolute", bottom: 70, left: 12, background: "#1a2428", borderRadius: 16, padding: 12, boxShadow: "0 4px 24px rgba(0,0,0,.6)", border: "1px solid rgba(255,255,255,.08)", zIndex: 50, display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 4, width: 280, animation: "popIn .18s ease" }}>
          <div style={{ gridColumn: "1/-1", fontSize: 11, color: "#8696a0", marginBottom: 4, padding: "0 2px" }}>Figurinhas</div>
          {STICKERS.map(sticker => (
            <button
              key={sticker}
              onClick={e => { e.stopPropagation(); handleSendSticker(sticker); }}
              disabled={!author.trim()}
              style={{ background: "none", border: "none", cursor: author.trim() ? "pointer" : "not-allowed", fontSize: 26, padding: 4, borderRadius: 8, transition: "background .15s", lineHeight: 1 }}
              onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,.1)")}
              onMouseLeave={e => (e.currentTarget.style.background = "none")}
            >
              {sticker}
            </button>
          ))}
        </div>
      )}

      {/* ── INPUT BAR ── */}
      <div style={{ background: "rgba(18,27,33,.97)", padding: "8px 12px", flexShrink: 0, backdropFilter: "blur(12px)", borderTop: "1px solid rgba(255,255,255,.06)", position: "relative" }}>
        <form onSubmit={handleSubmit} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Botão de figurinha */}
          <button
            type="button"
            onClick={e => { e.stopPropagation(); setShowStickers(v => !v); }}
            style={{ background: showStickers ? "rgba(0,168,132,.2)" : "none", border: "none", cursor: "pointer", color: showStickers ? "#00a884" : "#8696a0", fontSize: 22, padding: "0 2px", flexShrink: 0, borderRadius: 8, transition: "all .2s" }}
            tabIndex={-1}
            title="Figurinhas"
          >
            😊
          </button>

          <input
            ref={inputRef}
            style={{ flex: 1, background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.1)", outline: "none", borderRadius: 24, padding: "10px 18px", color: "#e9edef", fontSize: 15, caretColor: "#00a884", fontFamily: "inherit" }}
            placeholder={author ? "Digite uma mensagem" : "Defina seu nome primeiro…"}
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            disabled={!author.trim()}
          />

          <button
            type="submit"
            disabled={!newMessage.trim() || !author.trim() || sending}
            style={{ width: 44, height: 44, borderRadius: "50%", background: newMessage.trim() && author.trim() ? "#00a884" : "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.1)", display: "flex", alignItems: "center", justifyContent: "center", cursor: newMessage.trim() && author.trim() ? "pointer" : "not-allowed", flexShrink: 0, transition: "all .25s", boxShadow: newMessage.trim() && author.trim() ? "0 0 14px rgba(0,168,132,.4)" : "none" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
          </button>
        </form>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity:0 } to { opacity:1 } }
        @keyframes popIn  { from { opacity:0; transform:scale(.85) translateY(6px) } to { opacity:1; transform:scale(1) translateY(0) } }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,.12); border-radius: 2px; }
        input::placeholder { color: #8696a0; }
      `}</style>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ fontSize: 13, color: "#8696a0", fontWeight: 600, padding: "12px 20px 8px", letterSpacing: ".6px", textTransform: "uppercase" }}>{title}</div>
      {children}
    </div>
  );
}
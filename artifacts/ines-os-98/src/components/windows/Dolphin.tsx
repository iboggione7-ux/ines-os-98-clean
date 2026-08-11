const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

export function Dolphin() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        padding: "24px 20px",
        backgroundColor: "#ECE9D8",
        fontFamily: F,
        gap: "14px",
        userSelect: "none",
      }}
    >
      {/* Dolphin pixel art */}
      <img
        src="/icons/dolphin-icon.png"
        width="80"
        height="80"
        style={{ objectFit: "contain", imageRendering: "pixelated" }}
        alt="dolphin"
      />

      {/* Retro terminal-style message box */}
      <div
        style={{
          border: "2px inset #aaa",
          backgroundColor: "#fff",
          padding: "12px 18px",
          textAlign: "center",
          maxWidth: "260px",
          boxShadow: "inset 1px 1px 0 #888",
        }}
      >
        <p style={{ fontSize: "12px", color: "#000080", margin: 0, lineHeight: 1.6 }}>
          Totally not a virus.
          <br />
          Trust me… I'm a dolphin.
        </p>
      </div>

      {/* Fake program metadata, classic Win98 style */}
      <div style={{ textAlign: "center" }}>
        <p style={{ fontSize: "10px", color: "#808080", margin: 0 }}>
          DolphinWare™ v1.0 for Windows 98
        </p>
        <p style={{ fontSize: "10px", color: "#808080", margin: "2px 0 0" }}>
          © 1998 Definitely Not A Virus Corp.
        </p>
      </div>
    </div>
  );
}

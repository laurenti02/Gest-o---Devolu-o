export function MarcaNTK({ subtitulo }: { subtitulo?: string }) {
  return (
    <div className="ntk-brandbar">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-nautika-branca.png" alt="Grupo Nautika" />
      {subtitulo && <div className="ntk-brandbar-sub">{subtitulo}</div>}
    </div>
  );
}

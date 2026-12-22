// Componente "Marca" do Penpot. O texto herda a cor de onde a marca está.
export function Marca() {
  return (
    <div className="flex h-8 items-center gap-3">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="fill-destaque">
        <path d="M12 2c4 4 6 7 6 11a6 6 0 0 1-12 0c0-4 2-7 6-11Z" />
      </svg>
      <span className="text-lg font-extrabold">Firekeeper</span>
    </div>
  );
}

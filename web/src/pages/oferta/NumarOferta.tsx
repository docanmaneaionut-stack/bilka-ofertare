// Numarul ofertei din randul de sus al paginii, cu varianta ei. V16 (docs/OBSERVATII-ECRAN.md v1.11): pe telefon
// varianta se scrie scurt („· v2”), ca numarul si varianta sa se vada intregi; textul titlului ramane cel intreg
// („ZEG-0012 · varianta 2”) - forma scurta o pune foaia de stil, din „data-scurt”.
export function NumarOferta({ numar, versiune }: { numar: string; versiune: number }) {
  return (
    <h1>
      {numar}
      {versiune > 1 && (
        <span className="varianta" data-scurt={` · v${versiune}`}>
          <span className="varianta-lung"> · varianta {versiune}</span>
        </span>
      )}
    </h1>
  );
}

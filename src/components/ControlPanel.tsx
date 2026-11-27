import { useState } from "react";
import {
  type CoxeterDynkinDiagram,
  parseCoxeterLabel,
} from "@/maths/CoxeterDynkinDiagram";

export type BuildStatus =
  | { state: "pending" }
  | { state: "success"; durationMs: number }
  | { state: "error"; message: string };

interface ControlPanelProps {
  diagram: CoxeterDynkinDiagram;
  onDiagramEdit: (diagram: CoxeterDynkinDiagram | null) => void;
  status: BuildStatus;
}

const inputStyles =
  "!bg-transparent !border-none !outline-none text-center w-[30px] h-[30px] text-inherit font-bold hover:!bg-[var(--background-color)] focus:!bg-[var(--background-color)]";
const cellStyles =
  "border-2 border-[var(--border-color)] w-[30px] text-center font-bold";

export default function ControlPanel({
  diagram,
  onDiagramEdit,
  status,
}: ControlPanelProps) {
  const [draft, setDraft] = useState<{ pair: string; text: string }>();
  const invalidDraft = draft && !parseCoxeterLabel(draft.text);

  function updateLabel(pair: string, text: string) {
    setDraft({ pair, text });
    const label = parseCoxeterLabel(text);
    if (!label) {
      if (!invalidDraft) onDiagramEdit(null);
      return;
    }
    const [numerator, denominator] = diagram.labels[pair];
    if (label[0] !== numerator || label[1] !== denominator) {
      onDiagramEdit(diagram.withLabel(pair, label));
    } else if (invalidDraft) onDiagramEdit(diagram);
  }

  const draftError = invalidDraft
    ? `${draft.pair} に正の整数または分数を入力してください（例 2、5/2）。`
    : undefined;
  const error =
    draftError ?? (status.state === "error" ? status.message : undefined);

  return (
    <div className="absolute bottom-4 left-4 flex flex-col gap-4 items-start z-10">
      <output
        className={`mt-2.5 flex min-h-10 max-w-72 items-center text-xs p-1.5 bg-[var(--background-color)] border-2 border-[var(--border-color)] ${
          error
            ? "text-[var(--error-color)]"
            : status.state === "success"
              ? "text-[var(--success-color)]"
              : "text-[var(--text-color-secondary)]"
        }`}
      >
        {error ??
          (status.state === "success"
            ? `多胞体の生成に成功しました（${status.durationMs.toFixed(2)} ms）`
            : "多胞体の生成中...")}
      </output>
      <div className="flex flex-col items-center text-xl bg-[var(--background-color)] border-2 border-[var(--border-color)] p-4">
        <div className="flex items-center justify-center mb-2.5">
          {diagram.gens.map((gen) => (
            <button
              key={gen}
              type="button"
              className={`${cellStyles} ${inputStyles} cursor-pointer`}
              aria-label={`ノード ${gen}`}
              aria-pressed={diagram.nodeMarks[gen] === "x"}
              onClick={() => onDiagramEdit(diagram.toggleNode(gen))}
            >
              {diagram.nodeMarks[gen]}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[0.75rem_auto_0.75rem] items-stretch gap-x-0.5">
          <span
            aria-hidden="true"
            className="border-l-2 border-[var(--text-color)] [border-radius:100%_0_0_100%_/_50%_0_0_50%]"
          />
          <table className="border-collapse w-auto" aria-label="コクセター行列">
            <tbody>
              {diagram.gens.map((row) => (
                <tr key={row}>
                  {diagram.gens.map((col) => {
                    const pair = row + col;
                    if (row === col) {
                      return (
                        <td
                          key={col}
                          className={`${cellStyles} text-[var(--text-color-secondary)]`}
                        >
                          1
                        </td>
                      );
                    }
                    const [num, den] = diagram.labels[pair];
                    const displayValue =
                      den === 1 ? String(num) : `${num}/${den}`;
                    return (
                      <td key={col} className={`${cellStyles} text-inherit`}>
                        <input
                          aria-label={`鏡 ${row} と ${col} のラベル`}
                          aria-invalid={Boolean(
                            draftError && draft?.pair === pair,
                          )}
                          className={inputStyles}
                          type="text"
                          value={
                            draft?.pair === pair ? draft.text : displayValue
                          }
                          onChange={(event) =>
                            updateLabel(pair, event.target.value)
                          }
                          onBlur={() => {
                            if (invalidDraft && draft.pair === pair)
                              onDiagramEdit(diagram);
                            setDraft(undefined);
                          }}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <span
            aria-hidden="true"
            className="border-r-2 border-[var(--text-color)] [border-radius:0_100%_100%_0_/_0_50%_50%_0]"
          />
        </div>
      </div>
    </div>
  );
}

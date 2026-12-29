import { useEffect, useState } from 'react';
import { isFlagged, setFlag } from '../db/db';
import type { QuizQuestion } from '../lib/packs';
import { correctChoiceIndexes, gradeQuestion, isMultiQuestion } from '../lib/quiz';
import { useAppStore } from '../store';
import { GuessedCheckbox } from './GuessedCheckbox';

export function QuizCard({
  packId,
  question,
  onSubmit,
}: {
  packId: string;
  question: QuizQuestion;
  onSubmit: (correct: boolean, guessed: boolean) => void;
}) {
  const bumpStats = useAppStore((state) => state.bumpStats);
  const [selected, setSelected] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [guessed, setGuessed] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const correctIndexes = correctChoiceIndexes(question);
  const lastCorrect = submitted ? gradeQuestion(question, selected) : false;

  useEffect(() => {
    setSelected([]);
    setSubmitted(false);
    setGuessed(false);
    let cancelled = false;
    void isFlagged(packId, question.id).then((value) => {
      if (!cancelled) {
        setFlagged(value);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [packId, question.id]);

  return (
    <div>
      <div className="flex justify-end">
        <button
          type="button"
          className={`rounded border px-3 py-1 text-sm ${flagged ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-300'}`}
          onClick={() => {
            const next = !flagged;
            setFlagged(next);
            void setFlag(packId, question.id, next).then(() => {
              bumpStats();
            });
          }}
        >
          {flagged ? 'Flagged' : 'Flag'}
        </button>
      </div>
      <p className="mt-4 whitespace-pre-wrap text-lg">{question.prompt}</p>
      {isMultiQuestion(question) ? (
        <p className="mt-2 text-sm text-slate-500">Select every correct choice.</p>
      ) : null}
      <ul className="mt-4 space-y-2">
        {question.choices.map((choice, choiceIndex) => {
          const checked = selected.includes(choiceIndex);
          const showCorrect = submitted && correctIndexes.includes(choiceIndex);
          const showWrong = submitted && checked && !correctIndexes.includes(choiceIndex);
          return (
            <li key={choice}>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded border px-3 py-2 ${
                  showCorrect
                    ? 'border-emerald-500 bg-emerald-50'
                    : showWrong
                      ? 'border-orange-400 bg-orange-50'
                      : 'border-slate-200'
                }`}
              >
                <input
                  type={isMultiQuestion(question) ? 'checkbox' : 'radio'}
                  name={`choice-${question.id}`}
                  className="mt-1"
                  disabled={submitted}
                  checked={checked}
                  onChange={() => {
                    if (submitted) {
                      return;
                    }
                    if (isMultiQuestion(question)) {
                      setSelected((current) =>
                        current.includes(choiceIndex)
                          ? current.filter((value) => value !== choiceIndex)
                          : [...current, choiceIndex],
                      );
                      return;
                    }
                    setSelected([choiceIndex]);
                  }}
                />
                <span>{choice}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {submitted ? (
        <div className="mt-5 rounded border border-slate-200 bg-slate-50 px-4 py-3">
          <p className={`font-semibold ${lastCorrect ? 'text-emerald-700' : 'text-orange-700'}`}>
            {lastCorrect ? 'Correct' : 'Wrong'}
          </p>
          <p className="mt-2 text-sm">
            Right answer: {correctIndexes.map((choiceIndex) => question.choices[choiceIndex]).join('; ')}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{question.explanation}</p>
          {question.docs !== undefined ? (
            <a
              className="mt-2 inline-block text-sm text-sky-700 hover:underline"
              href={question.docs}
              target="_blank"
              rel="noreferrer"
            >
              Docs
            </a>
          ) : null}
        </div>
      ) : null}
      <div className="mt-5 flex items-center justify-end gap-4">
        <GuessedCheckbox guessed={guessed} locked={submitted} onChange={setGuessed} />
        {submitted ? (
          <button
            type="button"
            className="rounded bg-[#3b82c4] px-4 py-2 text-white hover:bg-[#2f6ea8]"
            onClick={() => {
              onSubmit(lastCorrect, guessed);
            }}
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            className="rounded bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700 disabled:bg-slate-300"
            disabled={selected.length === 0}
            onClick={() => {
              setSubmitted(true);
            }}
          >
            Submit
          </button>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { ReciteQuestion } from '../lib/packs';
import { matchesRecite } from '../lib/recite';
import { GuessedCheckbox } from './GuessedCheckbox';

export function ReciteCard({
  question,
  onSubmit,
}: {
  question: ReciteQuestion;
  onSubmit: (correct: boolean, guessed: boolean) => void;
}) {
  const [value, setValue] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [guessed, setGuessed] = useState(false);
  const correct = submitted ? matchesRecite(value, question.accept) : false;

  useEffect(() => {
    setValue('');
    setSubmitted(false);
    setGuessed(false);
  }, [question.id]);

  return (
    <div className="space-y-4">
      <p className="whitespace-pre-wrap text-lg">{question.prompt}</p>
      <label className="block text-sm">
        Command
        <textarea
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-sm"
          rows={3}
          value={value}
          disabled={submitted}
          onChange={(event) => {
            setValue(event.target.value);
          }}
        />
      </label>
      {submitted ? (
        <div className="rounded border border-slate-200 bg-slate-50 px-4 py-3">
          <p className={`font-semibold ${correct ? 'text-emerald-700' : 'text-orange-700'}`}>
            {correct ? 'Pass' : 'Fail'}
          </p>
          {question.explanation !== undefined ? (
            <p className="mt-2 whitespace-pre-wrap text-sm">{question.explanation}</p>
          ) : null}
          {!correct ? (
            <p className="mt-2 font-mono text-sm text-slate-700">Accepted: {question.accept[0]}</p>
          ) : null}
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
      <div className="flex items-center justify-end gap-4">
        <GuessedCheckbox guessed={guessed} locked={submitted} onChange={setGuessed} />
        {submitted ? (
          <button
            type="button"
            className="rounded bg-[#3b82c4] px-4 py-2 text-white hover:bg-[#2f6ea8]"
            onClick={() => {
              onSubmit(correct, guessed);
            }}
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            className="rounded bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700 disabled:bg-slate-300"
            disabled={value.trim().length === 0}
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

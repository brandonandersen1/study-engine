import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GuessedCheckbox } from '../../components/GuessedCheckbox';
import { db, isFlagged, setFlag } from '../../db/db';
import { recordStudyResult } from '../../lib/study';
import type { QuizQuestion } from '../../lib/packs';
import {
  buildFullExam,
  correctChoiceIndexes,
  gradeQuestion,
  isMultiQuestion,
  itemsInDomain,
  quizItems,
  shuffleItems,
} from '../../lib/quiz';
import type { StudySnapshot } from '../../lib/useStudy';
import { useAppStore } from '../../store';

type ExamMode = 'full' | 'category' | 'review';

interface AnsweredItem {
  question: QuizQuestion;
  selected: number[];
  correct: boolean;
  guessed: boolean;
}

export function ExamScreen({
  snapshot,
  mode,
}: {
  snapshot: StudySnapshot;
  mode: ExamMode;
}) {
  const { domainId } = useParams();
  const bumpStats = useAppStore((state) => state.bumpStats);
  const questionKey = snapshot.pack.questions.map((item) => item.id).join(',');
  const packQuestionsRef = useRef(snapshot.pack.questions);
  packQuestionsRef.current = snapshot.pack.questions;
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuestions(snapshot.pack.questions, mode, domainId),
  );
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [guessed, setGuessed] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const [questionStartedAt, setQuestionStartedAt] = useState(() => Date.now());
  const [examStartedAt, setExamStartedAt] = useState(() => Date.now());
  const [answers, setAnswers] = useState<AnsweredItem[]>([]);
  const [reviewQuestions, setReviewQuestions] = useState<QuizQuestion[] | null>(null);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeQuestions = reviewQuestions ?? questions;
  const question = activeQuestions[index];
  const activeMode: ExamMode = reviewQuestions === null ? mode : 'review';

  useEffect(() => {
    setQuestions(buildQuestions(packQuestionsRef.current, mode, domainId));
    setIndex(0);
    setSelected([]);
    setSubmitted(false);
    setGuessed(false);
    setQuestionStartedAt(Date.now());
    setExamStartedAt(Date.now());
    setAnswers([]);
    setReviewQuestions(null);
    setFinished(false);
    setError(null);
  }, [snapshot.pack.id, mode, domainId, questionKey]);

  useEffect(() => {
    if (question === undefined) {
      return;
    }
    let cancelled = false;
    void isFlagged(snapshot.pack.id, question.id).then((value) => {
      if (!cancelled) {
        setFlagged(value);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [question, snapshot.pack.id]);

  if (mode === 'category' && domainId !== undefined && !snapshot.pack.domains.some((domain) => domain.id === domainId)) {
    return <p>Unknown domain.</p>;
  }

  if (activeQuestions.length === 0) {
    return (
      <section className="rounded border border-slate-300 bg-white px-6 py-8">
        <p>This exam has no multiple choice or multi-select questions yet.</p>
        <Link to="/category-exam" className="mt-4 inline-block text-sky-700 hover:underline">
          Back to Category Exam
        </Link>
      </section>
    );
  }

  if (finished) {
    return (
      <ResultsView
        answers={answers}
        packName={snapshot.pack.name}
        domains={snapshot.pack.domains}
        onReviewMissed={() => {
          const missed = answers.filter((answer) => !answer.correct).map((answer) => answer.question);
          setReviewQuestions(missed);
          setIndex(0);
          setSelected([]);
          setSubmitted(false);
          setGuessed(false);
          setQuestionStartedAt(Date.now());
          setExamStartedAt(Date.now());
          setAnswers([]);
          setFinished(false);
        }}
      />
    );
  }

  if (question === undefined) {
    return <p>Question not found.</p>;
  }

  const progress = ((index + (submitted ? 1 : 0)) / activeQuestions.length) * 100;
  const correctIndexes = correctChoiceIndexes(question);
  const lastCorrect = submitted ? gradeQuestion(question, selected) : false;

  return (
    <section className="mx-auto max-w-3xl rounded border border-slate-300 bg-white px-6 py-5">
      <div className="flex items-center justify-between gap-4 text-sm text-slate-600">
        <p>
          Question {index + 1} of {activeQuestions.length}
        </p>
        <button
          type="button"
          className={`rounded border px-3 py-1 ${flagged ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-300'}`}
          onClick={() => {
            const next = !flagged;
            setFlagged(next);
            void setFlag(snapshot.pack.id, question.id, next).then(() => {
              bumpStats();
            });
          }}
        >
          {flagged ? 'Flagged' : 'Flag'}
        </button>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded bg-slate-200">
        <div className="h-full bg-[#3b82c4]" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-5 whitespace-pre-wrap text-lg">{question.prompt}</p>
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
                  name="choice"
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
      {error !== null ? <p className="mt-4 text-orange-700">{error}</p> : null}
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
              if (index + 1 >= activeQuestions.length) {
                void finishExam(snapshot.pack.id, activeMode, answers, examStartedAt).then(() => {
                  bumpStats();
                  setFinished(true);
                });
                return;
              }
              setIndex((current) => current + 1);
              setSelected([]);
              setSubmitted(false);
              setGuessed(false);
              setQuestionStartedAt(Date.now());
            }}
          >
            {index + 1 >= activeQuestions.length ? 'See results' : 'Next'}
          </button>
        ) : (
          <button
            type="button"
            className="rounded bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700 disabled:bg-slate-300"
            disabled={selected.length === 0}
            onClick={() => {
              const correct = gradeQuestion(question, selected);
              const answered: AnsweredItem = {
                question,
                selected: [...selected],
                correct,
                guessed,
              };
              void recordStudyResult({
                itemId: question.id,
                packId: snapshot.pack.id,
                mode: activeMode,
                correct,
                guessed,
                score: correct ? 1 : 0,
                timeTakenMs: Date.now() - questionStartedAt,
              })
                .then(() => {
                  setAnswers((current) => [...current, answered]);
                  setSubmitted(true);
                  setError(null);
                  bumpStats();
                })
                .catch((caught: unknown) => {
                  setError(caught instanceof Error ? caught.message : 'Could not save this answer.');
                });
            }}
          >
            Submit
          </button>
        )}
      </div>
    </section>
  );
}

function buildQuestions(
  packQuestions: StudySnapshot['pack']['questions'],
  mode: ExamMode,
  domainId: string | undefined,
): QuizQuestion[] {
  const items = quizItems(packQuestions);
  if (mode === 'full') {
    return buildFullExam(items);
  }
  if (mode === 'category' && domainId !== undefined) {
    return shuffleItems(itemsInDomain(items, domainId));
  }
  return [];
}

async function finishExam(
  packId: string,
  mode: ExamMode,
  answers: readonly AnsweredItem[],
  startedAt: number,
): Promise<void> {
  if (mode !== 'full') {
    return;
  }
  await db.sessions.add({
    packId,
    mode: 'full',
    startedAt,
    finishedAt: Date.now(),
    tasks: answers.map((answer) => ({
      itemId: answer.question.id,
      earned: answer.correct ? 1 : 0,
      total: 1,
    })),
  });
}

function ResultsView({
  answers,
  packName,
  domains,
  onReviewMissed,
}: {
  answers: readonly AnsweredItem[];
  packName: string;
  domains: StudySnapshot['pack']['domains'];
  onReviewMissed: () => void;
}) {
  const correct = answers.filter((answer) => answer.correct).length;
  const missed = answers.filter((answer) => !answer.correct);
  const byDomain = domains
    .map((domain) => {
      const domainAnswers = answers.filter((answer) => answer.question.domain === domain.id);
      return {
        id: domain.id,
        name: domain.name,
        total: domainAnswers.length,
        correct: domainAnswers.filter((answer) => answer.correct).length,
      };
    })
    .filter((row) => row.total > 0);

  return (
    <section className="mx-auto max-w-3xl rounded border border-slate-300 bg-white px-6 py-5">
      <h2 className="text-2xl font-semibold">Results</h2>
      <p className="mt-2 text-slate-600">{packName}</p>
      <p className="mt-4 text-lg">
        Score: {correct}/{answers.length} ({answers.length === 0 ? 0 : Math.round((correct / answers.length) * 100)}%)
      </p>
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className="px-3 py-2">Domain</th>
            <th className="px-3 py-2">Correct</th>
            <th className="px-3 py-2">Questions</th>
          </tr>
        </thead>
        <tbody>
          {byDomain.map((row) => (
            <tr key={row.id} className="border-t border-slate-200">
              <td className="px-3 py-2">{row.name}</td>
              <td className="px-3 py-2">{row.correct}</td>
              <td className="px-3 py-2">{row.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-5 space-y-2 text-sm">
        {answers.map((answer, answerIndex) => (
          <li key={`${answer.question.id}-${answerIndex}`} className="rounded border border-slate-200 px-3 py-2">
            <p className="whitespace-pre-wrap">{answer.question.prompt}</p>
            <p className="mt-1 text-slate-600">
              {answer.correct ? 'Correct' : 'Wrong'}
              {answer.guessed ? (
                <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800">guessed</span>
              ) : null}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-3">
        {missed.length > 0 ? (
          <button
            type="button"
            className="rounded bg-orange-500 px-4 py-2 text-white hover:bg-orange-600"
            onClick={onReviewMissed}
          >
            Review Missed
          </button>
        ) : null}
        <Link to="/" className="rounded border border-slate-300 px-4 py-2 hover:bg-slate-50">
          Dashboard
        </Link>
      </div>
    </section>
  );
}

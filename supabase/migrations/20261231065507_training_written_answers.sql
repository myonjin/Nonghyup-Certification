-- 연습 답안은 수집하지 않는다. 주관식은 모범답안을 보고 두 단계로 자기채점한다.
alter table public.quiz_questions
  add column model_answer text,
  drop constraint quiz_questions_question_kind_check,
  add constraint quiz_questions_question_kind_check
    check (question_kind in ('multiple_choice', 'ox', 'short_answer', 'essay')),
  add constraint quiz_questions_written_answer_check check (
    case when question_kind in ('short_answer', 'essay') then
      nullif(btrim(model_answer), '') is not null and
      nullif(btrim(explanation), '') is not null and
      choices = array['맞혔어요', '다시 볼게요']::text[] and answer_index = 0
    else model_answer is null end
  );

alter table public.user_study_progress
  drop constraint user_study_progress_mode_check,
  add constraint user_study_progress_mode_check
    check (mode in ('all', 'ox', 'multiple_choice', 'short_answer', 'essay'));

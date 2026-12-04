alter table public.quiz_sets add column area text not null default 'certification' check (area in ('certification','training'));
alter table public.quiz_sets alter column cert_id drop not null;
alter table public.quiz_sets add constraint quiz_sets_area_cert check (area='training' or cert_id is not null);
alter table public.quiz_questions add column question_kind text not null default 'multiple_choice' check (question_kind in ('multiple_choice','ox'));
alter table public.quiz_questions add constraint quiz_questions_ox_choices check (question_kind <> 'ox' or choices = array['O','X']::text[]);
create index quiz_sets_area_status_idx on public.quiz_sets(area,status);
create index quiz_questions_set_kind_idx on public.quiz_questions(set_id,question_kind,question_no);


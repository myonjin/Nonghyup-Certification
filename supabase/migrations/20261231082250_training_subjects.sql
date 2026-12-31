-- 통신연수를 과목(수신·카드, 방카, 외환, 여신)과 기출·연습문제로 나눈다.
-- 열과 빈 문제집만 더한다. 이전 화면은 새 열을 읽지 않고 문제가 없는 문제집을 숨기므로 배포 중에도 그대로 동작한다.
-- 되돌리기: category = 'bundle'인 문제집을 지우고 새 열 세 개를 없앤다. 원본 문제집과 문제는 바뀌지 않는다.
alter table public.quiz_sets
  add column subject text check (subject in ('deposit_card', 'bancassurance', 'fx', 'loan')),
  add column category text check (category in ('exam', 'practice', 'bundle'));

update public.quiz_sets
set subject = 'fx',
    category = case when title like '% · 연습 %' then 'practice' else 'exam' end
where area = 'training' and title like '외환 %';

-- 통신연수 문제집은 과목과 종류를 꼭 적는다. 빠뜨리면 어느 탭에도 나오지 않기 때문이다.
alter table public.quiz_sets
  add constraint quiz_sets_training_place check (
    case when area = 'training' then subject is not null and category is not null
    else subject is null and category is null end
  );

-- 같은 문제가 여러 시험지에 실렸을 때 대표 문제를 가리킨다. 묶음에서는 한 번만 보인다.
alter table public.quiz_questions
  add column duplicate_of uuid references public.quiz_questions(id) on delete set null,
  add constraint quiz_questions_not_own_copy check (duplicate_of <> id);
create index quiz_questions_duplicate_of_idx on public.quiz_questions(duplicate_of);

-- 묶음의 풀이 기록을 저장할 자리. 문제는 넣지 않는다. id는 src/lib/training-study.ts와 같아야 한다.
insert into public.quiz_sets (id, area, subject, category, title, source_label, status) values
  ('1658a3fc-7508-447f-9196-f34cc87eb5ab', 'training', 'deposit_card', 'bundle', '수신·카드 총문제', '과목 묶음', 'published'),
  ('6ddcaed1-eee5-4d17-96be-4f7c66372cbf', 'training', 'deposit_card', 'bundle', '수신·카드 기출', '과목 묶음', 'published'),
  ('84fd2d40-bbaf-4851-b40b-5a230528a005', 'training', 'deposit_card', 'bundle', '수신·카드 연습문제', '과목 묶음', 'published'),
  ('0cca7e45-806f-4d17-93c3-53f57717ab3d', 'training', 'bancassurance', 'bundle', '방카 총문제', '과목 묶음', 'published'),
  ('f601c03d-7ec6-46ae-a579-984283aa5370', 'training', 'bancassurance', 'bundle', '방카 기출', '과목 묶음', 'published'),
  ('dfd1b8b0-dec0-436c-8689-c01a9880ebfe', 'training', 'bancassurance', 'bundle', '방카 연습문제', '과목 묶음', 'published'),
  ('935fcd61-7f26-4542-b7a4-0091c8f0ff42', 'training', 'fx', 'bundle', '외환 총문제', '과목 묶음', 'published'),
  ('ae0d182f-ccc0-41ea-b977-d92b5bb9d41f', 'training', 'fx', 'bundle', '외환 기출', '과목 묶음', 'published'),
  ('1f108a1e-bbf1-48b5-8738-7388fdd27b81', 'training', 'fx', 'bundle', '외환 연습문제', '과목 묶음', 'published'),
  ('c90a005e-837c-4d1f-b3c1-b76f67ab85cc', 'training', 'loan', 'bundle', '여신 총문제', '과목 묶음', 'published'),
  ('e296b280-6638-4ab6-bb80-ad4286ea0658', 'training', 'loan', 'bundle', '여신 기출', '과목 묶음', 'published'),
  ('4f5d3fb1-f49c-41b7-93cf-39901873436a', 'training', 'loan', 'bundle', '여신 연습문제', '과목 묶음', 'published');

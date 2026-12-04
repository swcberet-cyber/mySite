'use strict';

const storageKey = 'mySite.study.v1';
const goalForm = document.querySelector('#goal-form');
const recordForm = document.querySelector('#record-form');
const feedback = document.querySelector('#feedback');
const reviews = document.querySelector('#reviews');
const historyList = document.querySelector('#history');
const cancelEdit = document.querySelector('#cancel-edit');
let editingId = null;
let state = { goal: null, records: [] };

function notify(message, isError = false) {
  feedback.textContent = message;
  feedback.toggleAttribute('data-error', isError);
  feedback.hidden = false;
}

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) state = JSON.parse(saved);
} catch {
  notify('저장된 기록을 불러올 수 없습니다.', true);
}

function save(nextState, message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextState));
  } catch {
    notify('브라우저에 저장할 수 없습니다. 저장 공간과 설정을 확인해 주세요.', true);
    return false;
  }
  state = nextState;
  render();
  notify(message);
  return true;
}

function dateString(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function endDate(start) {
  const date = new Date(`${start}T12:00:00`);
  date.setDate(date.getDate() + 27);
  return dateString(date);
}

function roundKey(round) {
  return round.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
}

function button(label, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = 'secondary';
  control.textContent = label;
  control.addEventListener('click', action);
  return control;
}

function listRow(text, action) {
  const item = document.createElement('li');
  const row = document.createElement('div');
  const description = document.createElement('span');
  row.className = 'row';
  description.textContent = text;
  row.append(description, action);
  item.append(row);
  return item;
}

function setReviewed(recordId, number, completed) {
  const records = state.records.map(record => {
    if (record.id !== recordId) return record;
    const reviewed = completed
      ? [...record.reviewed, number]
      : record.reviewed.filter(problem => problem !== number);
    return { ...record, reviewed };
  });
  save({ ...state, records }, completed ? '복습을 완료했습니다.' : '복습 완료를 취소했습니다.');
}

function render() {
  const { goal, records } = state;
  const end = goal ? endDate(goal.start) : '';
  const eligible = goal ? records.filter(record => record.studied >= goal.start && record.studied <= end) : [];
  const count = new Set(eligible.map(record => roundKey(record.round))).size;
  document.querySelector('#progress').textContent = `${count} / 3회`;
  document.querySelector('#period').textContent = goal
    ? `${goal.title} · ${goal.start} ~ ${end}`
    : '목표를 등록하면 학습 기간의 완료 회차를 집계합니다.';

  reviews.replaceChildren();
  const today = dateString();
  const dueRecords = records.filter(record => record.due && record.due <= today)
    .sort((first, second) => first.due.localeCompare(second.due));
  for (const record of dueRecords) {
    for (const number of record.problems) {
      if (record.reviewed.includes(number)) continue;
      const action = button('복습 완료', () => setReviewed(record.id, number, true));
      action.setAttribute('aria-label', `${record.round} ${number}번 복습 완료`);
      reviews.append(listRow(`${record.round} · ${number}번 · 예정일 ${record.due}`, action));
    }
  }
  document.querySelector('#review-empty').textContent = reviews.children.length
    ? '' : '오늘까지 복습할 미완료 문제가 없습니다.';

  historyList.replaceChildren();
  for (const record of [...records].sort((first, second) => second.studied.localeCompare(first.studied))) {
    const problems = record.problems.join(', ') || '없음';
    const due = record.due || '없음';
    const details = `${record.studied} · ${record.round} · 틀린 문제 ${problems} · 복습 예정일 ${due}`;
    const item = listRow(details, button('수정', () => editRecord(record)));
    if (record.reviewed.length) {
      const completed = document.createElement('ul');
      completed.setAttribute('aria-label', '복습 완료 문제');
      for (const number of record.reviewed) {
        completed.append(listRow(
          `${number}번 복습 완료`,
          button('완료 취소', () => setReviewed(record.id, number, false))
        ));
      }
      item.append(completed);
    }
    historyList.append(item);
  }
  document.querySelector('#history-empty').textContent = records.length ? '' : '저장된 학습 기록이 없습니다.';
}

function editRecord(record) {
  editingId = record.id;
  const fields = recordForm.elements;
  fields.studied.value = record.studied;
  fields.round.value = record.round;
  fields.problems.value = record.problems.join(', ');
  fields.due.value = record.due;
  document.querySelector('#record-title').textContent = '학습 기록 수정';
  document.querySelector('#save-record').textContent = '수정 저장';
  cancelEdit.hidden = false;
  fields.studied.focus();
}

function resetRecordForm() {
  editingId = null;
  recordForm.reset();
  recordForm.elements.studied.value = dateString();
  document.querySelector('#record-title').textContent = '학습 기록 추가';
  document.querySelector('#save-record').textContent = '기록 저장';
  cancelEdit.hidden = true;
}

goalForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = goalForm.elements.namedItem('title').value.trim();
  const start = goalForm.elements.start.value;
  if (!title) {
    notify('목표명을 입력해 주세요.', true);
    return;
  }
  save({ ...state, goal: { title, start } }, '학습 목표를 저장했습니다.');
});

recordForm.addEventListener('submit', event => {
  event.preventDefault();
  const { studied, round, problems, due } = recordForm.elements;
  const roundName = round.value.trim();
  const tokens = problems.value.split(/[\s,]+/).filter(Boolean);
  if (!roundName || tokens.some(token => !/^\d+$/.test(token) || !Number.isSafeInteger(Number(token)) || Number(token) < 1)) {
    notify('기출 회차를 입력하고 틀린 문제 번호는 양의 정수로 적어 주세요.', true);
    return;
  }
  if (tokens.length && !due.value) {
    notify('틀린 문제가 있으면 복습 예정일을 입력해 주세요.', true);
    due.focus();
    return;
  }

  const previous = state.records.find(record => record.id === editingId);
  const numbers = [...new Set(tokens.map(Number))].sort((first, second) => first - second);
  const reviewed = previous && roundKey(previous.round) === roundKey(roundName)
    ? previous.reviewed.filter(number => numbers.includes(number))
    : [];
  const record = {
    id: previous?.id ?? String(Math.max(0, ...state.records.map(entry => Number(entry.id))) + 1),
    studied: studied.value,
    round: roundName,
    problems: numbers,
    due: numbers.length ? due.value : '',
    reviewed
  };
  const records = previous
    ? state.records.map(entry => entry.id === record.id ? record : entry)
    : [...state.records, record];

  if (save({ ...state, records }, '학습 기록을 저장했습니다.')) resetRecordForm();
});

cancelEdit.addEventListener('click', resetRecordForm);
window.addEventListener('focus', render);
goalForm.elements.namedItem('title').value = state.goal?.title ?? '기출 3회분 풀기';
goalForm.elements.start.value = state.goal?.start ?? dateString();
resetRecordForm();
render();

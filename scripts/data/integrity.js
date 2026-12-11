/**
 * 24 Integrity check specifications (N01–N28), screen mappings, and action links.
 */
const INTEGRITY_RAW = `session|세션 만료·다시 로그인|Session expired and reauthentication|Сеанс истёк и повторный вход|계정,호출 화면,접근 권한|세션 만료,다시 로그인 필요,복귀 가능|N01
control|제어권 요청·상실|Control ownership and loss|Право управления и потеря доступа|조작 대상,점유자,만료 시각,조작 가능 여부|조회 전용,다른 작업자가 점유,제어권 만료,요청 가능|N02
connection|연결 진단·복구|Connection diagnostics and recovery|Диагностика и восстановление связи|로컬 제어기,Ara Edge / MQTT,마지막 수신,가능한 작업|미수신,연결 끊김,재연결 중,복구|N03 N20
dirty|미저장 변경 확인|Unsaved changes|Несохранённые изменения|현재 편집 대상,이동할 화면,저장 상태|계속 편집,변경 버림,저장 후 이동,저장 실패·편집 유지|N04
apply|저장·적용 결과|Save and apply status|Сохранение и применение|설정 대상,변경 전 값,편집 값,서버 접수,장치 적용,원본 재조회|편집 중,저장 접수,적용 완료,일부 적용,결과 미확인,충돌·최신값 비교,실패·편집 유지|N05
preview|천창 운전설정 미리보기|Vent policy preview|Предпросмотр режима форточки|동,천창 세트,좌우 채널,운전 구간,기준 시각,개도 제한|예정,적용 중,제한 상태|N06
copy|설정 복사·대상별 결과|Copy settings and target results|Копирование и результаты по целям|원본 동·장치,대상 동·장치,복사 설정,제외한 실측값,대상별 결과|복사 전 확인,적용 완료,일부 적용,복사 실패|N07
command|천창 명령 결과 상세|Vent command result|Результат команды форточки|명령 식별자,동·세트·좌우,요청값,요청 시각,접수 시각,출력 시각,피드백 시각,실패·차단 사유|접수 전,출력 확인,피드백 확인,결과 미확인,차단|N08
rain|강우 알람·현장 확인|Rain alarm and field inspection|Тревога о дожде и осмотр|대상 동·천창,명령·출력,시간 기반 추정 개도,육안 확인,현장 조치,복구 조건|미닫힘·활성 유지,완전 닫힘 확인,복구 조건 충족|N09 N10 N24
channel|천창 채널별 실측 개폐시간|Measured vent travel time by channel|Измеренное время хода канала|동,천창 세트,좌우,릴레이 채널,실측 열림 시간,실측 닫힘 시간|미입력,입력 확인,적용 결과 미확인|N11
sensor|센서 데이터 유효성|Sensor data quality|Достоверность данных датчика|센서,선택 동,최근 값,최근 수신 시각,데이터 품질|정상,수신 지연,미수신,복구|N12 N18
supplyTarget|공용 양액 공급 대상|Shared fertigation target|Цель подачи питательного раствора|양액기,실제 공급 동,구역,정책,목표량·시간|대상 확인,대상 수정,대상 미설치|N13
precheck|첫 급액 전 점검 상세|First supply precheck|Проверка перед первой подачей|점검 회차,점검 출처,탱크 수위,유량,밸브,EC·pH,차단 사유|미점검,점검 통과,차단·재점검|N14
queue|양액 대기·혼합탱크 점유|Supply queue and tank occupancy|Очередь подачи и занятость бака|양액기,현재 점유 정책,공급 동·구역,다음 전략,대기 순번|예정,대기,탱크 점유,공급 가능|N15
stop|양액 장치별 정지 결과|Stop result by device|Результат остановки по устройствам|양액기,펌프,밸브,정지 요청 시각,응답 시각,정지 결과|요청 기록,응답 미확인,정지 확인|N16
aiResult|AI 승인 후 실행 결과|AI execution after approval|Выполнение после одобрения ИИ|제안 ID,검토 결정,명령 접수,피드백,차단 사유|실행 대기,접수,완료,차단,미확인|N17
preferences|언어·글자 미리보기|Language and text preview|Просмотр языка и размера текста|언어,글자 크기,미리보기 문장|저장 전,저장 완료|N19
account|계정 상태와 접근 제한|Account status and access restriction|Статус учётной записи и ограничения|계정,권한,상태,접근 거부 사유,승인된 작업|활성,잠금,재설정 필요,접근 거부|N21
bench|설치 검증·시운전 결과|Installation and bench test result|Проверка монтажа и стендовый тест|동·장치,릴레이 채널,출력 요청,컨트롤러 응답,시험판 램프,현장 장비 확인|출력 미요청,요청 기록,응답 미확인,램프 확인|N22
manual|수동 조작·자동 복귀 결과|Manual controls and automatic return|Ручное управление и возврат в авто|대상 장치,지원 명령,현재 운전 모드,제어권,차단 사유,자동 복귀 상태|수동 요청,차단,자동 복귀 대기,자동 복귀 확인|N23
cycle|공급 회차·부분 공급 상세|Supply cycle and partial delivery|Цикл подачи и частичная подача|회차,양액기,공급 동,구역,목표량,확인된 공급량,중단 사유,시작·종료 시각|진행 중,완료,중단,부분 공급,결과 미확인|N25
policy|양액 운전 설정·버전|Supply policy and version|Настройки и версия политики подачи|양액기,구역,운전 주기,시간대,목표 EC·pH,레시피 버전,적용 시점|편집 중,저장됨,적용 대기,장치 적용 미확인|N26
roots|근권·결로·배액 상세|Root zone, condensation and drainage|Корневая зона, конденсация и дренаж|동·구역,근권 수분,결로 위험,배액량,배액 EC·pH,수신 시각,연결 공급 회차|정상 수신,미수신,배액 계측 미설치|N27
backup|백업 복원 범위·버전 확인|Backup scope and version|Область и версия восстановления|백업 파일,대상 시스템,파일 버전,복원 범위,기존 설정 변경,처리 결과|복원 전 확인,지원하지 않는 버전,복원 완료,복원 실패|N28`;

export const integritySpecs = Object.fromEntries(
  INTEGRITY_RAW.split('\n').map((line) => {
    const [key, ko, en, ru, fields, states, ids] = line.split('|');
    return [key, { title: [ko, en, ru], fields: fields.split(','), states: states.split(','), ids }];
  }),
);

export const integrityLinks = {
  1: ['preview', 'copy', 'channel', 'dirty', 'apply'],
  3: ['apply'],
  4: ['apply'],
  7: ['aiResult'],
  8: ['aiResult'],
  9: ['aiResult', 'control'],
  11: ['sensor'],
  12: ['sensor', 'connection'],
  13: ['sensor'],
  14: ['sensor'],
  15: ['sensor'],
  16: ['sensor', 'roots'],
  18: ['apply'],
  21: ['queue', 'policy'],
  22: ['cycle', 'stop', 'roots'],
  23: ['precheck', 'sensor'],
  24: ['policy', 'stop', 'apply'],
  25: ['precheck', 'control', 'apply'],
  26: ['precheck', 'policy', 'apply'],
  27: ['policy', 'cycle', 'apply'],
  28: ['supplyTarget', 'precheck', 'queue', 'stop', 'cycle', 'policy', 'dirty', 'apply'],
  29: ['supplyTarget', 'policy', 'dirty', 'apply'],
  30: ['policy', 'apply'],
  31: ['connection', 'bench'],
  32: ['queue', 'precheck'],
  33: ['policy', 'apply'],
  34: ['supplyTarget', 'queue', 'cycle', 'roots'],
  37: ['rain', 'command'],
  38: ['rain'],
  39: ['apply'],
  40: ['connection', 'backup'],
  41: ['session', 'control', 'account'],
  42: ['channel', 'bench', 'dirty', 'apply'],
  43: ['dirty', 'apply'],
  44: ['session', 'connection', 'preferences'],
  45: ['command'],
  46: ['manual', 'command'],
  47: ['manual', 'command'],
  48: ['manual', 'command'],
  49: ['manual', 'command'],
  50: ['manual', 'command'],
  51: ['command', 'manual'],
  52: ['preview', 'copy', 'channel', 'command', 'rain', 'control', 'manual'],
};

export const integrityActions = {
  session: [['login', 'login']],
  connection: [['vService', 'connection']],
  preview: [['ventStrategy', 'strategy']],
  copy: [['strategyCopy', 'previewCopy']],
  rain: [['vAlarm', 'vAlarm']],
  bench: [['vLab', 'vLab']],
  backup: [['vBackup', 'vBackup']],
  roots: [
    ['vRoot', 'vRoot'],
    ['vDrain', 'vDrain'],
  ],
  account: [['vAccount', 'vAccount']],
  preferences: [['display', 'display']],
};

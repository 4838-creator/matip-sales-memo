'use client';

import React, { useEffect, useMemo, useState } from 'react';

type Tri = '高' | '中' | '低';
type AssignmentType = '任せる' | '自分で';

type Deal = {
  id: string;
  createdAt: string; // ISO
  createdBy: string; // 担当者名
  clientName: string; // 会社名/担当者名（空欄可）
  memo: string;
  dueDate: string; // YYYY-MM-DD
  importance: Tri;
  money: Tri;
  urgency: Tri;
  assignmentType: AssignmentType;
  assignee: string;
  status: 'open' | 'done';
};

const USERS = [
  '結衣',
  '田中',
  '佐藤',
  '鈴木',
  '高橋',
  '伊藤',
  '渡辺',
  '小林',
  '加藤',
  '山本',
];

const TRI_SCORE: Record<Tri, number> = { 高: 3, 中: 2, 低: 1 };
const triTone = (v: Tri) => (v === '高' ? 'hi' : v === '中' ? 'mid' : 'lo');
const pillClass = (tone: 'hi' | 'mid' | 'lo') => `pill pill-${tone}`;


function todayYmd() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fmtDate(ymd: string) {
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-');
  return `${y}/${m}/${d}`;
}

function uuid() {
  return Math.random().toString(16).slice(2) + '-' + Date.now().toString(16);
}

export default function Page() {
  // 疑似ログイン（担当者名）
  const [me, setMe] = useState<string>('');
  const [meDraft, setMeDraft] = useState<string>('');

  // データ（今はローカル保存：次にSupabaseに差し替える）
  const [deals, setDeals] = useState<Deal[]>([]);
  const [tab, setTab] = useState<'list' | 'new' | 'done'>('list');

  // 一覧の表示制御
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'全件' | '自分担当' | '任せる' | '自分で' | '期限切れ'>('全件');
  const [sortBy, setSortBy] = useState<'期限が近い順' | '重要度' | '急ぎ度' | 'お金になりそう' | '新しい順'>(
    '期限が近い順'
  );

  // フォーム
  const [clientName, setClientName] = useState('');
  const [memo, setMemo] = useState('');
  const [dueDate, setDueDate] = useState(todayYmd());
  const [importance, setImportance] = useState<Tri>('中');
  const [money, setMoney] = useState<Tri>('中');
  const [urgency, setUrgency] = useState<Tri>('中');
  const [assignmentType, setAssignmentType] = useState<AssignmentType>('任せる');
  const [assignee, setAssignee] = useState<string>('結衣');

  // 初期ロード：localStorage
  useEffect(() => {
    const savedMe = localStorage.getItem('matip_me') || '';
    setMe(savedMe);
    setMeDraft(savedMe);

    const raw = localStorage.getItem('matip_deals');
    if (raw) {
      try {
        setDeals(JSON.parse(raw));
      } catch {
        setDeals([]);
      }
    }
  }, []);

  // 保存：localStorage
  useEffect(() => {
    localStorage.setItem('matip_deals', JSON.stringify(deals));
  }, [deals]);

  // 自分でを選んだら担当＝自分に固定
  useEffect(() => {
    if (!me) return;
    if (assignmentType === '自分で') setAssignee(me);
  }, [assignmentType, me]);

  // ログイン確定
  const confirmMe = () => {
    if (!meDraft) return;
    setMe(meDraft);
    localStorage.setItem('matip_me', meDraft);
    // 初回だけ担当者を自分に寄せる
    setAssignee(meDraft);
  };

  const logout = () => {
    setMe('');
    setMeDraft('');
    localStorage.removeItem('matip_me');
  };

  const markDone = (id: string) => {
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, status: 'done' } : d)));
  };

  const restore = (id: string) => {
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, status: 'open' } : d)));
  };

  const removeForever = (id: string) => {
    // 本当に消す（基本は使わない想定）
    setDeals((prev) => prev.filter((d) => d.id !== id));
  };

  const submit = () => {
    if (!me) return;
  
    // 先にタブを未完了へ
    setTab('list');
  
    const deal: Deal = {
      id: uuid(),
      createdAt: new Date().toISOString(),
      createdBy: me,
      clientName: clientName.trim(),
      memo: memo.trim(),
      dueDate,
      importance,
      money,
      urgency,
      assignmentType,
      assignee: assignmentType === '自分で' ? me : assignee,
      status: 'open',
    };
  
    setDeals((prev) => [deal, ...prev]);
  
    // 入力リセット
    setClientName('');
    setMemo('');
    setDueDate(todayYmd());
    setImportance('中');
    setMoney('中');
    setUrgency('中');
    setAssignmentType('任せる');
    setAssignee(me);
  };
  

  const filtered = useMemo(() => {
    const now = todayYmd();
    let list = deals.filter((d) => (tab === 'done' ? d.status === 'done' : d.status === 'open'));

    // 検索（顧客/メモ）
    const q = query.trim();
    if (q) {
      list = list.filter((d) => (d.clientName || '').includes(q) || (d.memo || '').includes(q));
    }

    // フィルタ
    if (filter === '自分担当' && me) list = list.filter((d) => d.assignee === me);
    if (filter === '任せる') list = list.filter((d) => d.assignmentType === '任せる');
    if (filter === '自分で') list = list.filter((d) => d.assignmentType === '自分で');
    if (filter === '期限切れ') list = list.filter((d) => d.dueDate < now);

    // ソート
    const sorters: Record<typeof sortBy, (a: Deal, b: Deal) => number> = {
      '期限が近い順': (a, b) => a.dueDate.localeCompare(b.dueDate),
      重要度: (a, b) => TRI_SCORE[b.importance] - TRI_SCORE[a.importance],
      急ぎ度: (a, b) => TRI_SCORE[b.urgency] - TRI_SCORE[a.urgency],
      'お金になりそう': (a, b) => TRI_SCORE[b.money] - TRI_SCORE[a.money],
      新しい順: (a, b) => b.createdAt.localeCompare(a.createdAt),
    };
    list = [...list].sort(sorters[sortBy]);

    return list;
  }, [deals, tab, query, filter, sortBy, me]);

  // ログイン画面
  if (!me) {
    return (
      <div className="wrap">
        <div className="card">
          <div className="title">マティップ 営業メモ</div>
          <div className="sub">担当者を選択（パスなし）</div>

          <label className="label">担当者</label>
          <select className="input" value={meDraft} onChange={(e) => setMeDraft(e.target.value)}>
            <option value="">選択してください</option>
            {USERS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <button className="btn" onClick={confirmMe} disabled={!meDraft}>
            この担当者で開始
          </button>

          <div className="hint">
            ※これは「社内メモ用」の簡易ログイン。なりすまし防止が必要になったらPIN追加で強化できる。
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap">
      <header className="topbar">
        <div>
          <div className="title">案件一覧</div>
          <div className="sub">ログイン中：{me}</div>
        </div>
        <div className="header-actions">
          <button className="ghost" onClick={() => setTab('list')}>
            未完了
          </button>
          <button className="ghost" onClick={() => setTab('done')}>
            完了
          </button>
          <button className="ghost" onClick={() => setTab('new')}>
            ＋ 新規
          </button>
          <button className="ghost danger" onClick={logout}>
            担当者変更
          </button>
        </div>
      </header>

      {tab !== 'new' && (
        <section className="panel">
          <div className="row">
            <input
              className="input"
              placeholder="検索：会社名/担当者名/メモ"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="row2">
            <div>
              <div className="label">フィルタ</div>
              <select className="input" value={filter} onChange={(e) => setFilter(e.target.value as any)}>
                <option>全件</option>
                <option>自分担当</option>
                <option>任せる</option>
                <option>自分で</option>
                <option>期限切れ</option>
              </select>
            </div>

            <div>
              <div className="label">並び替え</div>
              <select className="input" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)}>
                <option>期限が近い順</option>
                <option>重要度</option>
                <option>急ぎ度</option>
                <option>お金になりそう</option>
                <option>新しい順</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {tab === 'new' ? (
        <section className="card">
          <div className="title">新規案件</div>

          <div className="label">誰からの案件（会社名＋担当者名 / 空欄可）</div>
          <input className="input" value={clientName} onChange={(e) => setClientName(e.target.value)} />

          <div className="label">内容（メモ）</div>
          <textarea className="input" rows={4} value={memo} onChange={(e) => setMemo(e.target.value)} />

          <div className="row2">
            <div>
              <div className="label">いつまでに（期限）</div>
              <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div>
              <div className="label">重要度（顧客）</div>
              <select className="input" value={importance} onChange={(e) => setImportance(e.target.value as Tri)}>
                <option>高</option>
                <option>中</option>
                <option>低</option>
              </select>
            </div>
          </div>

          <div className="row2">
            <div>
              <div className="label">お金になりそう</div>
              <select className="input" value={money} onChange={(e) => setMoney(e.target.value as Tri)}>
                <option>高</option>
                <option>中</option>
                <option>低</option>
              </select>
            </div>
            <div>
              <div className="label">急ぎ度</div>
              <select className="input" value={urgency} onChange={(e) => setUrgency(e.target.value as Tri)}>
                <option>高</option>
                <option>中</option>
                <option>低</option>
              </select>
            </div>
          </div>

          <div className="label">担当の扱い</div>
          <div className="chips">
          <button
              className={assignmentType === '自分で' ? 'chip chip-on' : 'chip'}
              onClick={() => setAssignmentType('自分で')}
              type="button"
            >
              担当可
            </button><button
              className={assignmentType === '任せる' ? 'chip chip-on' : 'chip'}
              onClick={() => setAssignmentType('任せる')}
              type="button"
            >
              任せたい
            </button>
          </div>

          <div className="label">担当者</div>
          <select
            className="input"
            value={assignmentType === '自分で' ? me : assignee}
            onChange={(e) => setAssignee(e.target.value)}
            disabled={assignmentType === '自分で'}
          >
            {USERS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <button className="btn" onClick={submit} disabled={!memo.trim() && !clientName.trim()}>
            登録する
          </button>

          <button className="ghost" onClick={() => setTab('list')}>
            戻る
          </button>

          <div className="hint">※最初はローカル保存（このPC/スマホ内）。次で「社内共有DB」に変える。</div>
        </section>
      ) : (
        <section className="list">
          {filtered.length === 0 ? (
            <div className="empty">まだ案件がない（右上の「＋新規」から登録）</div>
          ) : (
            filtered.map((d) => (
              <div key={d.id} className="deal">
                <div className="deal-top">
                  <div className="deal-title">{d.clientName ? d.clientName : '（未入力）'}</div>
                  <div className="badge">期限: {fmtDate(d.dueDate)}</div>
                </div>

                <div className="deal-memo">{d.memo || '（メモなし）'}</div>

                <div className="meta-row">
                  <span className={pillClass(triTone(d.importance))}>重要：{d.importance}　</span>
                  <span className={pillClass(triTone(d.urgency))}>急ぎ：{d.urgency}　</span>
                  <span className={pillClass(triTone(d.money))}>お金：{d.money}　</span>
                </div>

                <div className="meta-row">
                  <span className="pill pill-neutral">担当：{d.assignee}　</span>
                  <span className="pill pill-neutral">種別：{d.assignmentType}　</span>
                  <span className="pill pill-neutral">入力：{d.createdBy}　</span>
                </div>


                <div className="actions">
                  {d.status === 'open' ? (
                    <button className="btn small" onClick={() => markDone(d.id)}>
                      完了
                    </button>
                  ) : (
                    <>
                      <button className="btn small" onClick={() => restore(d.id)}>
                        戻す
                      </button>
                      <button className="ghost danger small" onClick={() => removeForever(d.id)}>
                        完全削除
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}

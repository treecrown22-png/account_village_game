'use client';

import { useState, useEffect, useRef } from 'react';
import { useAccountStore, PRAISE_MESSAGES, NIGHT_EAT_MESSAGES, RECORD_PRAISE_MESSAGES, getCategory, getReceiptTitle, parseReceiptDate, CATEGORIES, CATEGORY_BUILDING_MAP, CURRENCIES, GEM_COSTS, type Expense } from '@/store/account-store';
import { createConfetti } from './components/utils';
import type { Toast as ToastType, PageType, ModalType, ReceiptData, StickerResult } from './components/types';
import { Toast } from './components/Toast';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { HomePage } from './components/HomePage';
import { LedgerPage } from './components/LedgerPage';
import { StickerPage } from './components/StickerPage';
import { VillagePage } from './components/VillagePage';
import { MyPage } from './components/MyPage';
import { ExpenseModal } from './components/ExpenseModal';
import { StickerResultModal } from './components/StickerResultModal';
import { ReceiptModal } from './components/ReceiptModal';
import { PraiseModal } from './components/PraiseModal';
import { NightEatModal } from './components/NightEatModal';
import './account.css';

export default function AccountPage() {
  const store = useAccountStore();
  const [mounted, setMounted] = useState(false);
  const [page, setPage] = useState<PageType>('home');
  const [toast, setToast] = useState<ToastType | null>(null);
  const [modal, setModal] = useState<ModalType>(null);
  const [stickerResult, setStickerResult] = useState<StickerResult | null>(null);
  const [praiseShow, setPraiseShow] = useState(false);
  const [praiseSuccess, setPraiseSuccess] = useState(true);
  const [praiseMessages, setPraiseMessages] = useState<string[]>(PRAISE_MESSAGES);
  const entryPraiseChecked = useRef(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [nightEatModalOpen, setNightEatModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setMounted(true), []);

  const showToast = (icon: string, msg: string) => {
    const id = Date.now();
    setToast({ id, icon, msg });
    setTimeout(() => setToast(null), 3000);
  };

  // 지출 기록 후 도둑 이벤트 시도 (방금 지출한 카테고리의 건물만 대상)
  const maybeTriggerThief = (categories: string[]) => {
    if (store.triggerThiefEvent(categories)) {
      const n = useAccountStore.getState().thiefEvent?.targets.length || 1;
      showToast('🦹', n > 1 ? '도둑이 2곳에 들었어요! 마을을 확인하세요' : '도둑이 들었어요! 마을을 확인하세요');
    }
  };

  // 입장 시 1회만: 야식을 참았으면 칭찬 팝업 (store 변경마다 재실행되지 않도록 ref로 가드)
  useEffect(() => {
    if (!mounted || entryPraiseChecked.current) return;
    entryPraiseChecked.current = true;
    store.checkNightSnack();
    const s = useAccountStore.getState();
    if (s.nightStreak >= 1 && !s.praisedToday) {
      setPraiseSuccess(true);
      setPraiseMessages(PRAISE_MESSAGES);
      setPraiseShow(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    // 1분마다 건물+시민 수익을 코인에 적립 (헤더에 실시간 반영됨)
    const iv = setInterval(() => {
      useAccountStore.getState().collectIncome();
    }, 60000);
    return () => clearInterval(iv);
  }, [mounted]);

  // 거래 당시 환율 조회 (실패 시 고정 근사 환율로 폴백)
  const getRate = async (currency: string, dateStr?: string): Promise<number> => {
    if (currency === 'KRW') return 1;
    try {
      const res = await fetch(`/api/exchange-rate?from=${currency}&date=${dateStr || 'latest'}`);
      if (res.ok) {
        const { rate } = await res.json();
        if (typeof rate === 'number' && rate > 0) return rate;
      }
    } catch { /* 폴백 */ }
    return CURRENCIES[currency]?.rate ?? 1;
  };

  const handleSaveExpense = async (name: string, amountStr: string, category: string, memo: string, currency: string = 'KRW') => {
    if (!name.trim() || !amountStr) {
      showToast('⚠️', '내용과 금액을 입력해주세요');
      return;
    }
    const amount = parseInt(amountStr);
    // 외화면 거래 날짜 환율로 원화 변환해 저장 (원래 금액은 메모에 기록)
    let krw = amount, finalMemo = memo;
    if (currency !== 'KRW') {
      const dateStr = modal === 'edit' && editingExpense ? editingExpense.date : undefined;
      const rate = await getRate(currency, dateStr);
      krw = Math.round(amount * rate);
      const sym = CURRENCIES[currency]?.symbol || '';
      finalMemo = `${memo ? memo + ' ' : ''}(${sym}${amount.toLocaleString()} · 환율 ${rate.toFixed(2)})`;
    }
    // 편집 모드: 기존 내역 수정
    if (modal === 'edit' && editingExpense) {
      store.editExpense(editingExpense.id, name.trim(), krw, category, finalMemo, 'KRW');
      showToast('✅', currency !== 'KRW' ? '원화로 변환해 수정했어요!' : '내역을 수정했어요!');
      setModal(null);
      setEditingExpense(null);
      return;
    }
    store.addExpense(name.trim(), krw, category, finalMemo, 'KRW');
    const coinReward = Math.floor(krw / 1000) + 1;
    showToast('✅', `${name.trim()} 기록 완료! +${coinReward}코인`);
    createConfetti();
    setModal(null);
    if (store.drawProgress >= 4) {
      setTimeout(() => showToast('🎁', '스티커 뽑기 가능!'), 1000);
    }
    maybeTriggerThief([category]);
  };

  const handleDrawSticker = () => {
    if (store.drawProgress < 5) return;
    // 추첨은 store에서 한 번만 수행하고, 그 결과를 그대로 팝업에 표시
    const result = store.drawSticker();
    if (!result) return;
    const { sticker, isNew } = result;
    if (sticker.rarity === 'epic') showToast('💎', '보너스 젬 1개!');
    if (sticker.rarity === 'legendary') showToast('🌟', '레전더리!');
    setStickerResult({ sticker, isNew });
    createConfetti();
  };

  const handleDrawGuaranteed = () => {
    if (store.gems < GEM_COSTS.guaranteedDraw) {
      showToast('⚠️', `보석이 부족해요 (${GEM_COSTS.guaranteedDraw}💎 필요)`);
      return;
    }
    const result = store.drawStickerGuaranteed();
    if (!result) return;
    const { sticker, isNew } = result;
    if (sticker.rarity === 'legendary') showToast('🌟', '레전더리!');
    setStickerResult({ sticker, isNew });
    createConfetti();
  };

  const handleRecordNightEat = () => {
    store.recordNightEat();
    showToast('🌙', '야식 기록됨');
    setPraiseSuccess(false);
    setPraiseMessages(NIGHT_EAT_MESSAGES);
    setPraiseShow(true);
  };

  const handleReceiptScan = async (file: File) => {
    setReceiptLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        try {
          const res = await fetch('/api/receipt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageBase64: base64 }),
          });
          if (!res.ok) throw new Error('API error');
          const data = await res.json();
          setReceiptData(data);
          setModal('receipt');
        } catch (err) {
          console.error(err);
          showToast('⚠️', '영수증 인식에 실패했습니다');
        } finally {
          setReceiptLoading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      showToast('⚠️', '파일 읽기에 실패했습니다');
      setReceiptLoading(false);
    }
  };

  const handleReceiptSave = async (currency: string = 'KRW') => {
    if (!receiptData) return;
    const receiptTitle = getReceiptTitle(receiptData);
    // 영수증 안의 거래 날짜를 기준으로 저장 (인식 실패 시 오늘 날짜)
    const receiptDate = parseReceiptDate(receiptData.date);
    // 외화면 거래 날짜 환율을 한 번만 조회해 전 항목에 적용
    const rate = currency !== 'KRW' ? await getRate(currency, receiptDate) : 1;
    const sym = CURRENCIES[currency]?.symbol || '';
    const toKrw = (amt: number) => (currency === 'KRW' ? amt : Math.round(amt * rate));
    const noteFor = (amt: number) => (currency === 'KRW' ? receiptTitle : `${receiptTitle} (${sym}${amt.toLocaleString()} · 환율 ${rate.toFixed(2)})`);
    const categoriesUsed = new Set<string>();
    if (receiptData.items && receiptData.items.length > 0) {
      receiptData.items.forEach((item) => {
        const category = item.category && CATEGORIES[item.category] ? item.category : getCategory(item.name);
        store.addExpenseNoBuilding(item.name, toKrw(item.amount), category, noteFor(item.amount), receiptDate, 'KRW');
        categoriesUsed.add(category);
      });
      showToast('✅', currency !== 'KRW' ? `${receiptData.items.length}개 항목 원화 변환 완료!` : `${receiptData.items.length}개 항목 기록 완료!`);
    } else if (receiptData.total) {
      store.addExpenseNoBuilding(noteFor(receiptData.total), toKrw(receiptData.total), 'etc', '', receiptDate, 'KRW');
      showToast('✅', '영수증 기록 완료!');
    }
    // 저장된 카테고리당 건물 1회만 레벨업 (중복 없이)
    const updatedCategories = new Set<string>();
    categoriesUsed.forEach((cat) => {
      if (!updatedCategories.has(cat) && CATEGORY_BUILDING_MAP[cat]) {
        store.levelUpBuildingForCategory(cat);
        updatedCategories.add(cat);
      }
    });
    createConfetti();
    setReceiptData(null);
    setModal(null);
    // 영수증 기록 완료 → 기록 실천/꾸준함에 대한 칭찬
    setPraiseSuccess(true);
    setPraiseMessages(RECORD_PRAISE_MESSAGES);
    setPraiseShow(true);
    maybeTriggerThief(Array.from(categoriesUsed));
  };

  const handleDeleteExpense = (id: number) => {
    store.deleteExpense(id);
    showToast('🗑️', '내역이 삭제되었습니다');
  };

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense);
    setModal('edit');
  };

  if (!mounted) return null;

  return (
    <div className="acct-container">
      <Header coins={store.coins} gems={store.gems} nightStreak={store.nightStreak} />

      {page === 'home' && (
        <div className="acct-page active">
          <HomePage
            expenses={store.expenses}
            nightStreak={store.nightStreak}
            receiptLoading={receiptLoading}
            onOpenModal={(m) => setModal(m as ModalType)}
            onReceiptScan={handleReceiptScan}
            onOpenEditModal={openEditModal}
            onDeleteExpense={handleDeleteExpense}
          />
        </div>
      )}

      {page === 'ledger' && (
        <div className="acct-page active">
          <LedgerPage
            expenses={store.expenses}
            reducedCategories={store.reducedCategories}
            onOpenEditModal={openEditModal}
            onDeleteExpense={handleDeleteExpense}
          />
        </div>
      )}

      {page === 'sticker' && (
        <div className="acct-page active">
          <StickerPage
            collectedStickers={store.stickers}
            drawProgress={store.drawProgress}
            monthlyOtaku={store.monthlyOtaku}
            gems={store.gems}
            onDrawSticker={handleDrawSticker}
            onDrawGuaranteed={handleDrawGuaranteed}
            onAddDrawProgress={(n) => store.addDrawProgress(n)}
            onAddGems={(n) => store.addGems(n)}
          />
        </div>
      )}

      {page === 'village' && (
        <div className="acct-page active">
          <VillagePage
            buildings={store.buildings}
            villageLevel={store.villageLevel}
            citizens={store.citizens}
            citizenList={store.citizenList}
            coins={store.coins}
            thiefEvent={store.thiefEvent}
            reducedCategories={store.reducedCategories}
            onBuyBuilding={(id) => store.buyBuilding(id)}
            onRemoveBuilding={(id) => store.removeBuilding(id)}
            onSwapBuildings={(a, b) => store.swapBuildings(a, b)}
            onMoveBuilding={(id, x, y) => store.moveBuildingTo(id, x, y)}
            onShowToast={showToast}
            onGenerateCitizen={() => store.generateCitizen()}
            onHireCitizen={(id) => store.hireCitizen(id)}
            onHireAllCitizens={() => store.hireAllCitizens()}
            gems={store.gems}
            onAssignCitizen={(cid, bid) => store.assignCitizen(cid, bid)}
            onAutoAssignCitizens={() => store.autoAssignCitizens()}
            onRerollCitizen={(id) => store.rerollCitizenStats(id)}
            onBustThief={() => store.bustThief()}
            onFireCitizen={(id) => store.fireCitizen(id)}
            onToggleReducedCategory={(cat) => store.toggleReducedCategory(cat)}
            onRepairBuilding={(id) => store.repairBuilding(id)}
            onTriggerThiefEvent={() => store.triggerThiefEvent([])}
            onForceThiefEvent={() => store.forceThiefEvent()}
            onDismissCitizen={(id) => store.dismissCitizen(id)}
            onAddCoins={(amount) => store.addCoins(amount)}
            onRecordWork={(name, amount, memo) => store.recordWork(name, amount, memo)}
          />
        </div>
      )}

      {page === 'mypage' && (
        <div className="acct-page active">
          <MyPage
            totalRecords={store.totalRecords}
            nightStreak={store.nightStreak}
            stickers={store.stickers}
            expenses={store.expenses}
            nightEatRecords={store.nightEatRecords}
            nightCheckHistory={store.nightCheckHistory}
            onOpenNightEatModal={() => setNightEatModalOpen(true)}
            onToggleNightClear={(date) => store.toggleNightClear(date)}
            onResetAll={() => store.resetAll()}
          />
        </div>
      )}

      <BottomNav currentPage={page} onPageChange={setPage} />
      <Toast toast={toast} />

      {(modal === 'add' || modal === 'edit') && (
        <ExpenseModal
          key={modal === 'edit' && editingExpense ? editingExpense.id : 'add'}
          mode={modal}
          initialData={modal === 'edit' && editingExpense ? {
            name: editingExpense.name,
            amount: String(editingExpense.amount),
            category: editingExpense.category,
            memo: editingExpense.memo || '',
            currency: editingExpense.currency || 'KRW',
          } : undefined}
          onSave={handleSaveExpense}
          onClose={() => { setModal(null); setEditingExpense(null); }}
        />
      )}

      {stickerResult && (
        <StickerResultModal result={stickerResult} onClose={() => setStickerResult(null)} />
      )}

      {praiseShow && (
        <PraiseModal
          success={praiseSuccess}
          messages={praiseMessages}
          onClose={() => setPraiseShow(false)}
        />
      )}

      {modal === 'receipt' && receiptData && (
        <ReceiptModal data={receiptData} onSave={handleReceiptSave} onClose={() => { setModal(null); setReceiptData(null); }} />
      )}

      {nightEatModalOpen && (
        <NightEatModal
          onSave={(food, quantity, time, reason, emotion) => {
            store.recordNightEatWithDetails(food, quantity, time, reason, emotion);
            showToast('🌙', '야식 기록 완료!');
            setNightEatModalOpen(false);
          }}
          onClose={() => setNightEatModalOpen(false)}
        />
      )}
    </div>
  );
}

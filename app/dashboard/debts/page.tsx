// Debts route entrypoint composing header stats, editable table, payoff plan, and modals.
'use client';

import ConfigurePayoffModal from './components/ConfigurePayoffModal';
import DebtsHeaderStats from './components/DebtsHeaderStats';
import DebtsModals from './components/DebtsModals';
import DebtsTable from './components/DebtsTable';
import PayoffPlanSection from './components/PayoffPlanSection';
import { useDebtsWorkspace } from './hooks/useDebtsWorkspace';

export default function Debts() {
  const ws = useDebtsWorkspace();

  return (
    <div className="debts-workspace fade-in">
      <DebtsHeaderStats
        loading={ws.loading}
        error={ws.error}
        unauthorized={ws.unauthorized}
        debtsCount={ws.debts.length}
        uploadingCsv={ws.uploadingCsv}
        csvInputRef={ws.csvInputRef}
        totalDebt={ws.totalDebt}
        totalPayments={ws.totalPayments}
        badDebt={ws.badDebt}
        totalDueNow={ws.totalDueNow}
        onRetry={ws.retryLoad}
        onDownloadTemplate={ws.downloadTemplate}
        onDownloadExport={ws.downloadExport}
        onFileUpload={ws.handleFileUpload}
        onOpenBonusModal={() => ws.setShowBonusModal(true)}
        onOpenAddModal={() => ws.setShowModal(true)}
      />

      <DebtsTable
        debts={ws.debts}
        loading={ws.loading}
        unauthorized={ws.unauthorized}
        visibleRows={ws.visibleRows}
        onChangeVisibleRows={ws.setVisibleRows}
        allDebtsTable={ws.allDebtsTable}
        committedPlan={ws.committedPlan}
        onOpenAddModal={() => ws.setShowModal(true)}
        onUpdateDebt={ws.updateDebtItem}
        onDeleteDebt={ws.deleteDebtItem}
        onOpenLinkModal={ws.openLinkModal}
      />

      {ws.payoff && !ws.loading && ws.debts.length > 0 && (
        <PayoffPlanSection
          payoff={ws.payoff}
          strategy={ws.strategy}
          onChangeStrategy={ws.setStrategy}
          targetMonths={ws.targetMonths}
          onChangeTargetMonths={ws.setTargetMonths}
          excludedDebtIds={ws.excludedDebtIds}
          committedPlan={ws.committedPlan}
          committing={ws.committing}
          hasDebts={ws.debts.length > 0}
          onCommitPlan={ws.commitPlan}
          onUnlockPlan={ws.unlockPlan}
          onOpenConfigure={() => ws.setShowPayoffConfig(true)}
        />
      )}

      <ConfigurePayoffModal
        open={ws.showPayoffConfig}
        payoffConfigTable={ws.payoffConfigTable}
        excludedDebtIds={ws.excludedDebtIds}
        onToggleDebt={ws.toggleDebtInPlan}
        onIncludeAll={() => ws.setExcludedDebtIds([])}
        onClose={() => ws.setShowPayoffConfig(false)}
      />

      <DebtsModals
        debts={ws.debts}
        submitting={ws.submitting}
        bonusPlan={ws.bonusPlan}
        onDismissBonusPlan={() => ws.setBonusPlan(null)}
        showModal={ws.showModal}
        onCloseModal={() => ws.setShowModal(false)}
        form={ws.form}
        setForm={ws.setForm}
        updateForm={ws.updateForm}
        onSubmitDebt={ws.handleSubmit}
        showBonusModal={ws.showBonusModal}
        onCloseBonusModal={() => ws.setShowBonusModal(false)}
        bonusForm={ws.bonusForm}
        setBonusForm={ws.setBonusForm}
        onSubmitBonus={ws.handleBonusSubmit}
        showLinkModal={ws.showLinkModal}
        linkModalDebt={ws.linkModalDebt}
        linkModalUrl={ws.linkModalUrl}
        setLinkModalUrl={ws.setLinkModalUrl}
        onCloseLinkModal={() => {
          ws.setShowLinkModal(false);
          ws.setLinkModalDebt(null);
        }}
        onSubmitLink={ws.handleLinkSave}
      />
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../hooks/useAuth";
import { useTranslation } from "../hooks/useTranslation";
import { usePlans } from "../hooks/usePlans";
import { usePolicies } from "../hooks/usePolicies";
import { useNominees } from "../hooks/useNominees";
import { supabase } from "../lib/supabase";
import { askMitraAssistant } from "../services/mitraService";
import {
  fetchPaymentByIdempotencyKey,
  submitSimulatedDemoPayment,
} from "../services/paymentService";
import { syncLocalPolicyReminders } from "../services/reminderService";
import { getMitraPreviewReply } from "../utils/mitraPreview";
import {
  MITRA_ERROR_CODES,
  validateMitraMessage,
} from "../utils/mitraResponse";
import {
  PAYMENT_ERROR_CODES,
  generateIdempotencyKey,
} from "../utils/paymentResponse";
import {
  createPendingPaymentStore,
  prepareOrReconcilePolicyAttempt,
  reconcilePendingAttempts,
} from "../utils/pendingPaymentStore";
import {
  buildWelcomeMessage,
  createMitraChatStore,
} from "../utils/mitraChatStore";
import { buildNotificationFeed } from "../utils/notificationFeed";
import { buildPolicyStatement } from "../utils/policyStatement";
import BottomTabBar from "../components/navigation/BottomTabBar";
import DemoInfoModal from "../components/common/DemoInfoModal";
import ToastBanner from "../components/common/ToastBanner";
import NotificationsSheet from "../components/home/NotificationsSheet";
import PlanDetailSheet from "../components/plans/PlanDetailSheet";
import AddDemoPolicySheet from "../components/policies/AddDemoPolicySheet";
import PayConfirmSheet from "../components/policies/PayConfirmSheet";
import PolicyStatementSheet from "../components/policies/PolicyStatementSheet";
import SampleReceiptSheet from "../components/policies/SampleReceiptSheet";
import HomeScreen from "../screens/HomeScreen";
import PlansScreen from "../screens/PlansScreen";
import MitraScreen from "../screens/MitraScreen";
import PoliciesScreen from "../screens/PoliciesScreen";
import ProfileScreen from "../screens/ProfileScreen";

const DARK_HEADER_TABS = new Set(["home", "mitra"]);

function getLocalizedPayErrorMessage(errorCode, t) {
  switch (errorCode) {
    case PAYMENT_ERROR_CODES.UNAUTHENTICATED:
    case PAYMENT_ERROR_CODES.SESSION_EXPIRED:
      return t("pay_err_auth");
    case PAYMENT_ERROR_CODES.FORBIDDEN:
      return t("pay_err_forbidden");
    case PAYMENT_ERROR_CODES.ALREADY_PAID_UP:
      return t("pay_err_already_paid");
    case PAYMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT:
      return t("pay_err_conflict");
    case PAYMENT_ERROR_CODES.TIMEOUT:
      return t("pay_err_timeout");
    case PAYMENT_ERROR_CODES.NETWORK_ERROR:
      return t("pay_err_network");
    case PAYMENT_ERROR_CODES.SERVICE_UNAVAILABLE:
    case PAYMENT_ERROR_CODES.NOT_CONFIGURED:
      return t("pay_err_unavailable");
    default:
      return t("pay_err_generic");
  }
}

export default function MainAppShell() {
  const insets = useSafeAreaInsets();
  const { user, session, profile, isConfigured } = useAuth();
  const { language, t } = useTranslation();
  const plansData = usePlans();
  const policiesData = usePolicies(user?.id);
  const nomineesData = useNominees(user?.id);

  const [activeTab, setActiveTab] = useState("home");
  const [infoModal, setInfoModal] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);
  const [addPolicyOpen, setAddPolicyOpen] = useState(false);
  const [payCheckout, setPayCheckout] = useState(null);
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payErrorCode, setPayErrorCode] = useState(null);
  const [postPayReceipt, setPostPayReceipt] = useState(null);
  const [mitraPrompt, setMitraPrompt] = useState(null);
  const [mitraResponding, setMitraResponding] = useState(false);
  const [plansQuery, setPlansQuery] = useState("");
  const [plansCategory, setPlansCategory] = useState("All");
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimerRef = useRef(null);
  const payInFlightRef = useRef(false);
  const payPrepareInFlightRef = useRef(false);
  const chatHydratedUserRef = useRef(null);
  const activeUserIdRef = useRef(user?.id || null);
  const mitraInFlightRef = useRef(false);
  const mitraPreviewTimerRef = useRef(null);

  useEffect(() => {
    activeUserIdRef.current = user?.id || null;
  }, [user?.id]);

  const pendingPaymentStore = useMemo(
    () =>
      user?.id
        ? createPendingPaymentStore({ storage: AsyncStorage, userId: user.id })
        : null,
    [user?.id]
  );

  const mitraChatStore = useMemo(
    () =>
      user?.id
        ? createMitraChatStore({ storage: AsyncStorage, userId: user.id })
        : null,
    [user?.id]
  );

  const lookupServerPaymentByKey = useCallback(
    (idempotencyKey) =>
      fetchPaymentByIdempotencyKey({
        idempotencyKey,
        userId: user?.id,
        supabaseClient: supabase,
        isConfigured,
      }),
    [isConfigured, user?.id]
  );

  const firstName =
    (profile?.full_name || "there").trim().split(/\s+/)[0] || "there";
  const [mitraMessages, setMitraMessages] = useState(() => [
    buildWelcomeMessage(t("mitra_welcome", { name: firstName })),
  ]);

  useEffect(() => {
    setMitraMessages((prev) =>
      prev.map((m) =>
        m.id === "welcome"
          ? buildWelcomeMessage(t("mitra_welcome", { name: firstName }))
          : m
      )
    );
  }, [firstName, t]);

  // Hydrate persisted Mitra chat history per authenticated user
  useEffect(() => {
    if (mitraPreviewTimerRef.current) {
      clearTimeout(mitraPreviewTimerRef.current);
      mitraPreviewTimerRef.current = null;
    }
    mitraInFlightRef.current = false;
    setMitraResponding(false);

    if (!mitraChatStore || !user?.id) {
      chatHydratedUserRef.current = null;
      setMitraMessages([
        buildWelcomeMessage(t("mitra_welcome", { name: firstName })),
      ]);
      return;
    }

    let cancelled = false;
    const hydratingUserId = user.id;
    const previousHydratedUser = chatHydratedUserRef.current;
    chatHydratedUserRef.current = null;

    if (previousHydratedUser && previousHydratedUser !== hydratingUserId) {
      setMitraMessages([
        buildWelcomeMessage(t("mitra_welcome", { name: firstName })),
      ]);
    }

    (async () => {
      const saved = await mitraChatStore.loadHistory();
      if (cancelled || activeUserIdRef.current !== hydratingUserId) return;

      setMitraMessages((prev) => {
        const welcome =
          prev.find((m) => m.id === "welcome") ||
          buildWelcomeMessage(t("mitra_welcome", { name: firstName }));
        const sameUserUnsaved = prev.filter((m) => m.id !== "welcome");
        if (sameUserUnsaved.length === 0) {
          return [welcome, ...saved];
        }
        const savedIds = new Set(saved.map((m) => m.id));
        const missingLocal = sameUserUnsaved.filter((m) => !savedIds.has(m.id));
        return [welcome, ...saved, ...missingLocal];
      });
      chatHydratedUserRef.current = hydratingUserId;
    })();

    return () => {
      cancelled = true;
    };
  }, [firstName, mitraChatStore, t, user?.id]);

  // Persist Mitra chat changes cleanly once hydrated for the current user
  useEffect(() => {
    if (!mitraChatStore || !user?.id || chatHydratedUserRef.current !== user.id) {
      return;
    }
    mitraChatStore.saveHistory(mitraMessages);
  }, [mitraChatStore, mitraMessages, user?.id]);

  // Passive sync of local due-date reminders with profile preference & unpaid policies
  useEffect(() => {
    if (!user?.id || policiesData.loading) {
      return;
    }
    syncLocalPolicyReminders({
      policies: policiesData.policies,
      remindersEnabled: Boolean(profile?.reminders_enabled),
      language,
      requestPermissionsIfNeeded: false,
    });
  }, [
    language,
    policiesData.loading,
    policiesData.policies,
    profile?.reminders_enabled,
    user?.id,
  ]);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      if (mitraPreviewTimerRef.current) {
        clearTimeout(mitraPreviewTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (postPayReceipt) {
        setPostPayReceipt(null);
        return true;
      }
      if (payCheckout) {
        if (!paySubmitting) {
          setPayCheckout(null);
          setPayErrorCode(null);
        }
        return true;
      }
      if (addPolicyOpen) {
        setAddPolicyOpen(false);
        return true;
      }
      if (statementOpen) {
        setStatementOpen(false);
        return true;
      }
      if (notificationsOpen) {
        setNotificationsOpen(false);
        return true;
      }
      if (selectedPlan) {
        setSelectedPlan(null);
        return true;
      }
      if (infoModal) {
        setInfoModal(null);
        return true;
      }
      if (activeTab !== "home") {
        setActiveTab("home");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    activeTab,
    addPolicyOpen,
    infoModal,
    notificationsOpen,
    payCheckout,
    paySubmitting,
    postPayReceipt,
    selectedPlan,
    statementOpen,
  ]);

  const getLocalizedMitraError = useCallback(
    (errorCode) => {
      switch (errorCode) {
        case MITRA_ERROR_CODES.EMPTY_MESSAGE:
          return t("mitra_err_empty");
        case MITRA_ERROR_CODES.MESSAGE_TOO_LONG:
          return t("mitra_err_too_long");
        case MITRA_ERROR_CODES.UNAUTHENTICATED:
        case MITRA_ERROR_CODES.SESSION_EXPIRED:
          return t("mitra_err_auth");
        case MITRA_ERROR_CODES.FORBIDDEN:
          return t("mitra_err_forbidden");
        case MITRA_ERROR_CODES.RATE_LIMITED:
          return t("mitra_err_rate_limit");
        case MITRA_ERROR_CODES.TIMEOUT:
          return t("mitra_err_timeout");
        case MITRA_ERROR_CODES.NETWORK_ERROR:
          return t("mitra_err_network");
        case MITRA_ERROR_CODES.SERVICE_UNAVAILABLE:
          return t("mitra_err_unavailable");
        default:
          return t("mitra_err_generic");
      }
    },
    [t]
  );

  const runMitraAssistantRequest = useCallback(
    async (questionText, { replaceErrorId = null } = {}) => {
      if (mitraInFlightRef.current) return;
      mitraInFlightRef.current = true;
      setMitraResponding(true);
      const requestUserId = user?.id || null;

      const typingMsg = { id: "typing", typing: true };
      setMitraMessages((prev) => {
        const filtered = replaceErrorId
          ? prev.filter((m) => m.id !== replaceErrorId && !m.typing)
          : prev.filter((m) => !m.typing);
        return [...filtered, typingMsg];
      });

      if (!isConfigured) {
        mitraPreviewTimerRef.current = setTimeout(() => {
          mitraPreviewTimerRef.current = null;
          if (activeUserIdRef.current !== requestUserId) {
            mitraInFlightRef.current = false;
            setMitraResponding(false);
            return;
          }
          const reply = getMitraPreviewReply({
            message: questionText,
            language,
            plans: plansData.plans,
            policies: policiesData.policies,
          });
          setMitraMessages((prev) => [
            ...prev.filter((m) => !m.typing),
            {
              id: `a-${Date.now()}`,
              from: "ai",
              ...reply,
              sources: [],
              grounded: false,
              isPreview: true,
            },
          ]);
          mitraInFlightRef.current = false;
          setMitraResponding(false);
        }, 450);
        return;
      }

      try {
        const result = await askMitraAssistant({
          message: questionText,
          language,
          session,
          supabaseClient: supabase,
          isConfigured,
        });

        if (activeUserIdRef.current !== requestUserId) return;

        if (result.ok) {
          setMitraMessages((prev) => [
            ...prev.filter((m) => !m.typing),
            {
              id: `a-${Date.now()}`,
              from: "ai",
              text: result.answer,
              sources: result.sources,
              grounded: result.grounded,
            },
          ]);
        } else {
          if (typeof __DEV__ !== "undefined" && __DEV__) {
            console.warn(
              "[Mitra] request failed:",
              result.errorCode,
              result.backendCode
            );
          }
          setMitraMessages((prev) => [
            ...prev.filter((m) => !m.typing),
            {
              id: `e-${Date.now()}`,
              from: "ai",
              text: getLocalizedMitraError(result.errorCode),
              isError: true,
              retryQuestion: questionText,
            },
          ]);
        }
      } finally {
        mitraInFlightRef.current = false;
        setMitraResponding(false);
      }
    },
    [
      getLocalizedMitraError,
      isConfigured,
      language,
      plansData.plans,
      policiesData.policies,
      session,
      user?.id,
    ]
  );

  const sendMitraMessage = useCallback(
    (rawText) => {
      if (mitraInFlightRef.current) return false;
      const validation = validateMitraMessage(rawText);
      if (!validation.valid) {
        if (validation.errorCode === MITRA_ERROR_CODES.MESSAGE_TOO_LONG) {
          showToast(t("mitra_err_too_long"));
        }
        return false;
      }

      const trimmed = validation.message;
      const userMsg = { id: `u-${Date.now()}`, from: "me", text: trimmed };
      setMitraMessages((prev) => [...prev, userMsg]);
      runMitraAssistantRequest(trimmed);
      return true;
    },
    [runMitraAssistantRequest, showToast, t]
  );

  const retryMitraMessage = useCallback(
    (errorItem) => {
      if (!errorItem?.retryQuestion || mitraInFlightRef.current) return;
      runMitraAssistantRequest(errorItem.retryQuestion, {
        replaceErrorId: errorItem.id,
      });
    },
    [runMitraAssistantRequest]
  );

  const handleClearMitraChat = useCallback(async () => {
    if (mitraInFlightRef.current) return;
    if (mitraChatStore) {
      await mitraChatStore.clearHistory();
    }
    setMitraMessages([
      buildWelcomeMessage(t("mitra_welcome", { name: firstName })),
    ]);
    showToast(t("mitra_cleared_toast"));
  }, [firstName, mitraChatStore, showToast, t]);

  const notificationFeed = useMemo(
    () =>
      buildNotificationFeed({
        policies: policiesData.policies,
        payments: policiesData.payments,
        remindersEnabled: Boolean(profile?.reminders_enabled),
      }),
    [policiesData.payments, policiesData.policies, profile?.reminders_enabled]
  );

  const policyStatement = useMemo(
    () =>
      buildPolicyStatement({
        profile,
        userEmail: user?.email,
        policies: policiesData.policies,
        payments: policiesData.payments,
      }),
    [policiesData.payments, policiesData.policies, profile, user?.email]
  );

  const askMitra = useCallback((prompt) => {
    setMitraPrompt(prompt || null);
    setActiveTab("mitra");
  }, []);

  const openInfoModal = useCallback((modalConfig) => {
    setInfoModal(modalConfig);
  }, []);

  useEffect(() => {
    if (!pendingPaymentStore || policiesData.loading || !user?.id) {
      return;
    }

    let cancelled = false;
    (async () => {
      const res = await reconcilePendingAttempts({
        store: pendingPaymentStore,
        payments: policiesData.payments,
        fetchPaymentByIdempotencyKey: lookupServerPaymentByKey,
      });

      if (cancelled || res.reconciled.length === 0) {
        return;
      }

      const lastRecovered = res.reconciled[res.reconciled.length - 1].payment;
      showToast(
        t("pay_reconciled_toast", {
          ref: lastRecovered.reference_id,
        })
      );
      await policiesData.refresh();
    })();

    return () => {
      cancelled = true;
    };
  }, [
    lookupServerPaymentByKey,
    pendingPaymentStore,
    policiesData.loading,
    policiesData.payments,
    policiesData.refresh,
    showToast,
    t,
    user?.id,
  ]);

  const startPolicyPayment = useCallback(
    async (policy) => {
      if (!policy?.id || payPrepareInFlightRef.current || payInFlightRef.current) {
        return;
      }
      payPrepareInFlightRef.current = true;

      try {
        const prepared = await prepareOrReconcilePolicyAttempt({
          store: pendingPaymentStore,
          policy,
          payments: policiesData.payments,
          fetchPaymentByIdempotencyKey: lookupServerPaymentByKey,
        });

        if (prepared.action === "reconciled_existing" && prepared.payment) {
          await policiesData.refresh();
          showToast(
            t("pay_reconciled_toast", {
              ref: prepared.payment.reference_id,
            })
          );
          setPostPayReceipt({
            policyId: policy.id,
            policySnapshot: policy,
            paymentId: prepared.payment.id,
            fallbackPayment: prepared.payment,
          });
          return;
        }

        const total = Number(policy.total_premiums ?? 0);
        const paid = Number(policy.premiums_paid ?? 0);
        const isPaidUp =
          policy.status === "Paid up" || (total > 0 && paid >= total);

        if (isPaidUp) {
          if (pendingPaymentStore && prepared.attemptKey) {
            await pendingPaymentStore.clearPendingAttempt({
              attemptKey: prepared.attemptKey,
              policyId: policy.id,
              idempotencyKey: prepared.idempotencyKey,
            });
          }
          openInfoModal({
            title: t("pay_already_paid_title"),
            badge: t("academic_notice"),
            description: t("pay_already_paid_desc", {
              plan: policy.plan_name,
              no: policy.synthetic_policy_no,
            }),
          });
          return;
        }

        setPayErrorCode(null);
        setPayCheckout({
          policy,
          attemptKey: prepared.attemptKey,
          idempotencyKey: prepared.idempotencyKey,
        });
      } finally {
        payPrepareInFlightRef.current = false;
      }
    },
    [
      lookupServerPaymentByKey,
      openInfoModal,
      pendingPaymentStore,
      policiesData,
      showToast,
      t,
    ]
  );

  const handleClosePaySheet = useCallback(() => {
    if (paySubmitting || payInFlightRef.current) return;
    setPayCheckout(null);
    setPayErrorCode(null);
  }, [paySubmitting]);

  const confirmPolicyPayment = useCallback(async () => {
    if (!payCheckout || payInFlightRef.current) return;

    payInFlightRef.current = true;
    setPaySubmitting(true);
    setPayErrorCode(null);

    const { policy: targetPolicy, attemptKey, idempotencyKey } = payCheckout;

    try {
      if (pendingPaymentStore) {
        await pendingPaymentStore.savePendingAttempt({
          policyId: targetPolicy.id,
          premiumsPaid: targetPolicy.premiums_paid,
          idempotencyKey,
        });
      }

      const result = await submitSimulatedDemoPayment({
        policyId: targetPolicy.id,
        idempotencyKey,
        session,
        supabaseClient: supabase,
        isConfigured,
      });

      if (!result.ok) {
        if (
          (result.errorCode === PAYMENT_ERROR_CODES.ALREADY_PAID_UP ||
            result.errorCode === PAYMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT) &&
          pendingPaymentStore
        ) {
          await pendingPaymentStore.clearPendingAttempt({
            attemptKey,
            policyId: targetPolicy.id,
            idempotencyKey,
          });
        }

        if (result.errorCode === PAYMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT) {
          const freshKey = generateIdempotencyKey(targetPolicy.id);
          setPayCheckout((prev) =>
            prev
              ? {
                  ...prev,
                  idempotencyKey: freshKey,
                }
              : prev
          );
        }

        setPayErrorCode(result.errorCode);
        return;
      }

      if (pendingPaymentStore) {
        await pendingPaymentStore.clearPendingAttempt({
          attemptKey,
          policyId: targetPolicy.id,
          idempotencyKey,
        });
      }

      const payment = result.payment;
      const total = Number(targetPolicy.total_premiums ?? 0);
      const policySnapshot = {
        ...targetPolicy,
        premiums_paid: payment.premiums_paid,
        next_due_date: payment.next_due_date || targetPolicy.next_due_date,
        status:
          total > 0 && payment.premiums_paid >= total ? "Paid up" : "In force",
      };

      await policiesData.refresh();

      setPayCheckout(null);
      setPayErrorCode(null);

      showToast(
        payment.is_duplicate
          ? t("pay_duplicate_toast", { ref: payment.reference_id })
          : t("pay_success_toast", { ref: payment.reference_id })
      );

      setTimeout(() => {
        setPostPayReceipt({
          policyId: targetPolicy.id,
          policySnapshot,
          paymentId: payment.payment_id,
          fallbackPayment: payment,
        });
      }, 100);
    } finally {
      payInFlightRef.current = false;
      setPaySubmitting(false);
    }
  }, [
    isConfigured,
    payCheckout,
    pendingPaymentStore,
    policiesData,
    session,
    showToast,
    t,
  ]);

  const renderActiveScreen = () => {
    if (activeTab === "home") {
      return (
        <HomeScreen
          plansData={plansData}
          policiesData={policiesData}
          goToTab={setActiveTab}
          askMitra={askMitra}
          openInfoModal={openInfoModal}
          onSelectPlan={setSelectedPlan}
          onPayPolicy={startPolicyPayment}
          unreadAlertCount={notificationFeed.unreadBadgeCount}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenStatement={() => setStatementOpen(true)}
        />
      );
    }

    if (activeTab === "plans") {
      return (
        <PlansScreen
          plansData={plansData}
          query={plansQuery}
          setQuery={setPlansQuery}
          selectedCategory={plansCategory}
          setSelectedCategory={setPlansCategory}
          onSelectPlan={setSelectedPlan}
          askMitra={askMitra}
        />
      );
    }

    if (activeTab === "mitra") {
      return (
        <MitraScreen
          messages={mitraMessages}
          isResponding={mitraResponding}
          onSendMessage={sendMitraMessage}
          onRetryMessage={retryMitraMessage}
          queuedPrompt={mitraPrompt}
          onConsumeQueuedPrompt={() => setMitraPrompt(null)}
          onSelectPlan={setSelectedPlan}
          onClearChat={handleClearMitraChat}
          goToTab={setActiveTab}
          showToast={showToast}
        />
      );
    }

    if (activeTab === "policies") {
      return (
        <PoliciesScreen
          plansData={plansData}
          policiesData={policiesData}
          askMitra={askMitra}
          openInfoModal={openInfoModal}
          onPayPolicy={startPolicyPayment}
          onOpenStatement={() => setStatementOpen(true)}
          onOpenAddPolicy={() => setAddPolicyOpen(true)}
        />
      );
    }

    return (
      <ProfileScreen
        nomineesData={nomineesData}
        policies={policiesData.policies}
        openInfoModal={openInfoModal}
        showToast={showToast}
      />
    );
  };

  const isDarkStatus = DARK_HEADER_TABS.has(activeTab);

  const receiptPolicy = postPayReceipt
    ? policiesData.policies.find((p) => p.id === postPayReceipt.policyId) ||
      postPayReceipt.policySnapshot
    : null;

  const receiptPayments = postPayReceipt
    ? policiesData.payments.filter(
        (pay) => pay.policy_id === postPayReceipt.policyId
      )
    : [];

  return (
    <View className="flex-1 bg-[#f6f8fc]">
      <StatusBar style={isDarkStatus ? "light" : "dark"} />

      <View className="flex-1">{renderActiveScreen()}</View>

      <BottomTabBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <ToastBanner
        message={toastMessage}
        bottomOffset={
          activeTab === "mitra" ? 168 + insets.bottom : 98 + insets.bottom
        }
      />

      <DemoInfoModal
        visible={Boolean(infoModal)}
        onClose={() => setInfoModal(null)}
        title={infoModal?.title || ""}
        badge={infoModal?.badge || t("academic_notice")}
        description={infoModal?.description || ""}
        primaryAction={infoModal?.primaryAction || null}
      />

      <PlanDetailSheet
        plan={selectedPlan}
        visible={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        onAskMitra={askMitra}
        onBuyDemo={(plan) => {
          setTimeout(() => {
            openInfoModal({
              title: t("buy_demo_title", { name: plan.name }),
              badge: t("buy_demo_badge"),
              description: t("buy_demo_desc"),
              primaryAction: {
                label: t("buy_demo_cta"),
                onPress: () =>
                  askMitra(
                    t("mitra_prompt_about_plan", { name: plan.name })
                  ),
              },
            });
          }, 100);
        }}
      />

      <PayConfirmSheet
        policy={payCheckout?.policy || null}
        visible={Boolean(payCheckout)}
        idempotencyKey={payCheckout?.idempotencyKey || ""}
        submitting={paySubmitting}
        errorCode={payErrorCode}
        errorMessage={
          payErrorCode ? getLocalizedPayErrorMessage(payErrorCode, t) : null
        }
        onConfirm={confirmPolicyPayment}
        onClose={handleClosePaySheet}
      />

      <SampleReceiptSheet
        policy={receiptPolicy}
        payments={receiptPayments}
        selectedPaymentId={postPayReceipt?.paymentId || null}
        fallbackPayment={postPayReceipt?.fallbackPayment || null}
        visible={Boolean(postPayReceipt)}
        onClose={() => setPostPayReceipt(null)}
      />

      <NotificationsSheet
        feed={notificationFeed}
        visible={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        onPayPolicy={(policy) => {
          setTimeout(() => startPolicyPayment(policy), 100);
        }}
        onOpenReceipt={(policy, payment) => {
          setTimeout(() => {
            setPostPayReceipt({
              policyId: policy.id,
              policySnapshot: policy,
              paymentId: payment.id,
              fallbackPayment: payment,
            });
          }, 100);
        }}
        onOpenPolicies={() => setActiveTab("policies")}
        onOpenReminderSettings={() => setActiveTab("profile")}
      />

      <PolicyStatementSheet
        statement={policyStatement}
        visible={statementOpen}
        onClose={() => setStatementOpen(false)}
        onOpenReceipt={(policy, payment) => {
          setTimeout(() => {
            setPostPayReceipt({
              policyId: policy.id,
              policySnapshot: policy,
              paymentId: payment.id,
              fallbackPayment: payment,
            });
          }, 100);
        }}
      />

      <AddDemoPolicySheet
        plans={plansData.plans}
        visible={addPolicyOpen}
        onClose={() => setAddPolicyOpen(false)}
        onCreated={async (newPolicy) => {
          setAddPolicyOpen(false);
          await policiesData.refresh();
          showToast(
            t("add_pol_created_toast", { no: newPolicy.synthetic_policy_no })
          );
        }}
      />
    </View>
  );
}

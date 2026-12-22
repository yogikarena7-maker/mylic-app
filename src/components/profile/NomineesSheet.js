import React, { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Pencil, Plus, Trash2, Users, X } from "lucide-react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { COLORS } from "../../theme/colors";
import { NOMINEE_RELATIONSHIPS } from "../../hooks/useNominees";
import BottomSheetModal from "../common/BottomSheetModal";
import AppButton from "../AppButton";

function translateRelationship(rel, t) {
  if (rel === "Spouse") return t("rel_spouse");
  if (rel === "Child") return t("rel_child");
  if (rel === "Parent") return t("rel_parent");
  if (rel === "Sibling") return t("rel_sibling");
  if (rel === "Other") return t("rel_other");
  return rel;
}

export default function NomineesSheet({
  visible,
  onClose,
  nominees,
  totalSharePercent,
  loading,
  error,
  onRefresh,
  onAddNominee,
  onUpdateNominee,
  onDeleteNominee,
}) {
  const { t } = useTranslation();
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState("Spouse");
  const [shareText, setShareText] = useState("");
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setFullName("");
    setRelationship("Spouse");
    setShareText("");
    setFormError(null);
  };

  const openAdd = () => {
    const remaining = Math.max(1, 100 - totalSharePercent);
    setEditingId(null);
    setFullName("");
    setRelationship("Spouse");
    setShareText(totalSharePercent < 100 ? String(remaining) : "");
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (nom) => {
    setEditingId(nom.id);
    setFullName(nom.full_name);
    setRelationship(nom.relationship);
    setShareText(String(nom.share_percent));
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmed = fullName.trim();
    const share = Number(shareText);

    if (trimmed.length < 2 || trimmed.length > 100) {
      setFormError(t("nominee_err_name"));
      return;
    }
    if (!Number.isInteger(share) || share < 1 || share > 100) {
      setFormError(t("nominee_err_share"));
      return;
    }

    const existingOtherShare = nominees
      .filter((n) => n.id !== editingId)
      .reduce((sum, n) => sum + Number(n.share_percent || 0), 0);

    if (existingOtherShare + share > 100) {
      setFormError(
        t("nominee_err_total", {
          next: existingOtherShare + share,
          rem: Math.max(0, 100 - existingOtherShare),
        })
      );
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        fullName: trimmed,
        relationship,
        sharePercent: share,
      };
      const res = editingId
        ? await onUpdateNominee(editingId, payload)
        : await onAddNominee(payload);

      if (res?.error) {
        setFormError(res.error);
        return;
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (nom) => {
    Alert.alert(
      t("nominees_remove_title"),
      t("nominees_remove_body", {
        name: nom.full_name,
        pct: nom.share_percent,
      }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("nominees_remove_btn"),
          style: "destructive",
          onPress: async () => {
            const res = await onDeleteNominee(nom.id);
            if (res?.error) {
              setFormError(res.error);
            }
          },
        },
      ]
    );
  };

  const safeClose = () => {
    if (saving) return;
    resetForm();
    onClose();
  };

  return (
    <BottomSheetModal visible={visible} onClose={safeClose}>
      <View className="pb-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-2.5 flex-1">
            <View className="w-11 h-11 rounded-full bg-lic-50 border border-lic-100 items-center justify-center">
              <Users size={20} color={COLORS.lic[700]} />
            </View>
            <View className="flex-1">
              <Text className="font-mukta-bold text-lg text-lic-900">
                {t("nominees_title")}
              </Text>
              <Text className="font-mukta text-xs text-slate-500">
                {t("nominees_allocated", { pct: totalSharePercent })}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={safeClose}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={t("close_nominees")}
            hitSlop={8}
            className="w-11 h-11 rounded-full bg-slate-100 items-center justify-center"
          >
            <X size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        {error ? (
          <View className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 p-3 gap-2">
            <Text className="font-mukta text-xs text-amber-900">{error}</Text>
            <AppButton title={t("retry")} variant="outline" onPress={onRefresh} />
          </View>
        ) : null}

        <View className="mt-4 gap-2.5">
          {loading ? (
            <Text className="font-mukta text-xs text-slate-500 py-3 text-center">
              {t("nominees_loading")}
            </Text>
          ) : nominees.length === 0 ? (
            <View className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <Text className="font-mukta text-xs text-slate-600 text-center">
                {t("nominees_empty")}
              </Text>
            </View>
          ) : (
            nominees.map((nom) => (
              <View
                key={nom.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-3.5 flex-row items-center justify-between gap-2"
              >
                <View className="flex-1">
                  <Text className="font-mukta-semibold text-sm text-slate-900">
                    {nom.full_name}
                  </Text>
                  <Text className="font-mukta text-xs text-slate-500">
                    {t("nominees_share_line", {
                      rel: translateRelationship(nom.relationship, t),
                      pct: nom.share_percent,
                    })}
                  </Text>
                </View>

                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => openEdit(nom)}
                    accessibilityRole="button"
                    accessibilityLabel={t("edit_nominee_label", {
                      name: nom.full_name,
                    })}
                    className="w-11 h-11 rounded-xl bg-lic-50 items-center justify-center"
                  >
                    <Pencil size={16} color={COLORS.lic[700]} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDelete(nom)}
                    accessibilityRole="button"
                    accessibilityLabel={t("remove_nominee_label", {
                      name: nom.full_name,
                    })}
                    className="w-11 h-11 rounded-xl bg-rose-50 items-center justify-center"
                  >
                    <Trash2 size={16} color="#be123c" />
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>

        {showForm ? (
          <View className="mt-4 rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <Text className="font-mukta-semibold text-sm text-lic-900 mb-3">
              {editingId ? t("nominees_edit_title") : t("nominees_add_title")}
            </Text>

            {formError ? (
              <View
                accessibilityLiveRegion="polite"
                className="mb-3 rounded-xl bg-rose-50 border border-rose-200 p-2.5"
              >
                <Text className="font-mukta text-xs text-rose-700">
                  {formError}
                </Text>
              </View>
            ) : null}

            <Text className="font-mukta-semibold text-xs text-slate-700 mb-1">
              {t("nominees_full_name")}
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder={t("nominee_name_ph")}
              placeholderTextColor="#64748b"
              accessibilityLabel={t("nominees_full_name")}
              className="bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 min-h-[46px] font-mukta text-sm text-slate-900 mb-3"
            />

            <Text className="font-mukta-semibold text-xs text-slate-700 mb-1.5">
              {t("nominees_rel")}
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-3">
              {NOMINEE_RELATIONSHIPS.map((rel) => {
                const active = relationship === rel;
                return (
                  <Pressable
                    key={rel}
                    onPress={() => setRelationship(rel)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`px-3.5 py-2 min-h-[42px] justify-center rounded-full border ${
                      active
                        ? "bg-lic-700 border-lic-700"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <Text
                      className={`font-mukta-medium text-xs ${
                        active ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {translateRelationship(rel, t)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text className="font-mukta-semibold text-xs text-slate-700 mb-1">
              {t("nominees_share_pct")}
            </Text>
            <TextInput
              value={shareText}
              onChangeText={setShareText}
              keyboardType="number-pad"
              placeholder="1–100"
              placeholderTextColor="#64748b"
              accessibilityLabel={t("nominees_share_pct")}
              className="bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 min-h-[46px] font-mukta text-sm text-slate-900 mb-4"
            />

            <View className="flex-row gap-2">
              <View className="flex-1">
                <AppButton
                  title={t("cancel")}
                  variant="outline"
                  onPress={resetForm}
                  disabled={saving}
                />
              </View>
              <View className="flex-1">
                <AppButton
                  title={editingId ? t("save") : t("add")}
                  onPress={handleSave}
                  loading={saving}
                />
              </View>
            </View>
          </View>
        ) : (
          <View className="mt-4">
            <AppButton
              title={
                totalSharePercent >= 100
                  ? t("nominees_full_btn")
                  : t("nominees_add_btn")
              }
              variant="secondary"
              disabled={totalSharePercent >= 100}
              onPress={openAdd}
              icon={<Plus size={16} color={COLORS.lic[700]} />}
            />
          </View>
        )}
      </View>
    </BottomSheetModal>
  );
}

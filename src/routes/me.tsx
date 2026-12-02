import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LogIn, LogOut, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { PageHeader } from "@/components/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getCert } from "@/lib/catalog";
import { formatKoreanFullDate } from "@/lib/kst";
import { computeStanding, formatPoints } from "@/lib/level";
import { pageHead } from "@/lib/seo";
import { getSupabase } from "@/lib/supabase";
import { useCredentials, useIsAdmin, useProfile, useUserMutations } from "@/lib/user-data";

export const Route = createFileRoute("/me")({
  head: () => pageHead("내정보", "취득한 자격과 취득일을 등록하고 관리하세요."),
  component: MePage,
});

function MePage() {
  const { user, ready, configured } = useAuth();

  return (
    <main>
      <PageHeader title="내정보" description={user?.email ?? "취득 자격과 계정 관리"} />
      {!ready ? (
        <p className="px-5 text-base text-muted-foreground">불러오는 중…</p>
      ) : user ? (
        <SignedIn />
      ) : (
        <section className="mx-5 rounded-3xl border border-border p-5">
          <h2 className="text-xl font-bold">{configured ? "로그인이 필요합니다" : "계정 서버가 연결되지 않았습니다"}</h2>
          <p className="mt-2 text-base text-muted-foreground">
            {configured
              ? "이메일로 로그인하면 취득한 자격과 퀘스트가 내 계정에 저장됩니다. 저장한 내용은 본인만 볼 수 있습니다."
              : "지금은 레벨표와 일정 달력만 볼 수 있습니다. 계정 서버가 연결되면 로그인과 저장을 사용할 수 있습니다."}
          </p>
          {configured ? (
            <Button asChild size="touch" className="mt-4 w-full">
              <Link to="/auth">
                <LogIn aria-hidden="true" />
                로그인 / 회원가입
              </Link>
            </Button>
          ) : null}
        </section>
      )}
    </main>
  );
}

function SignedIn() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const credentials = useCredentials();
  const profile = useProfile();
  const isAdmin = useIsAdmin();
  const { deleteCredential, saveDisplayName } = useUserMutations();
  const [dialog, setDialog] = useState<CredentialDialogState | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    setName(profile.data?.display_name ?? "");
  }, [profile.data?.display_name]);

  const rows = credentials.data ?? [];
  const ownedIds = rows.map((r) => r.cert_id);
  const standing = computeStanding(ownedIds);
  const countedIds = new Set(standing.counted.map((c) => c.id));
  const deletingCert = deleting ? getCert(deleting) : undefined;

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await getSupabase()?.auth.signOut();
    void navigate({ to: "/", replace: true });
  };

  return (
    <>
      <section className="mx-5 rounded-3xl border border-border p-5" aria-labelledby="profile-heading">
        <h2 id="profile-heading" className="text-xl font-bold">
          프로필
        </h2>
        <form
          className="mt-3 grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            saveDisplayName.mutate(name, {
              onSuccess: () => toast.success("이름을 저장했습니다."),
              onError: (error) => toast.error(`저장하지 못했습니다. ${error.message}`),
            });
          }}
        >
          <label className="grid gap-1.5 text-base font-semibold">
            이름(별명)
            <input
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 김농협"
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <Button type="submit" variant="outline" size="touch" disabled={saveDisplayName.isPending}>
            이름 저장
          </Button>
        </form>
        <p className="mt-4 text-base text-muted-foreground">
          현재 <strong className="text-foreground">Lv {standing.level}</strong> · {formatPoints(standing.points)}점
        </p>
      </section>

      <section className="mt-8 px-5" aria-labelledby="creds-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="creds-heading" className="text-xl font-bold">
            취득한 자격 <span className="text-muted-foreground tabular-nums">{rows.length}</span>
          </h2>
          <Button size="touch" className="h-11" onClick={() => setDialog({ mode: "add" })}>
            <Plus aria-hidden="true" />
            등록
          </Button>
        </div>
        {credentials.isError ? (
          <p className="mt-3 rounded-2xl bg-muted p-4 text-base text-destructive">취득 자격을 불러오지 못했습니다.</p>
        ) : rows.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-border p-5 text-base text-muted-foreground">
            등록한 자격이 없습니다. 지금은 Lv 0이에요. 취득한 자격을 등록해 보세요.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {rows.map((row) => {
              const cert = getCert(row.cert_id);
              if (!cert) return null;
              return (
                <li key={row.cert_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border border-border p-4">
                  <div className="min-w-0">
                    <p className="text-[1.0625rem] leading-snug font-semibold">{cert.name}</p>
                    <p className="mt-0.5 text-base text-muted-foreground">
                      취득일 {formatKoreanFullDate(row.acquired_on)} ·{" "}
                      {countedIds.has(cert.id) ? `${formatPoints(cert.points)}점 반영` : "미반영(상위 등급 보유)"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="touch-icon"
                      aria-label={`${cert.name} 취득일 수정`}
                      onClick={() => setDialog({ mode: "edit", certId: cert.id, acquiredOn: row.acquired_on })}
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="touch-icon"
                      className="text-destructive"
                      aria-label={`${cert.name} 삭제`}
                      onClick={() => setDeleting(cert.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-8 grid gap-3 px-5 pb-8">
        {isAdmin ? (
          <Button asChild variant="secondary" size="touch">
            <Link to="/admin">
              <ShieldCheck aria-hidden="true" />
              일정 관리(관리자)
            </Link>
          </Button>
        ) : null}
        <Button variant="outline" size="touch" onClick={() => void signOut()}>
          <LogOut aria-hidden="true" />
          로그아웃
        </Button>
      </section>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-sm">
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle className="text-xl">자격을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {deletingCert?.name} 등록을 삭제하면 레벨이 다시 계산됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-12 rounded-xl text-base">취소</AlertDialogCancel>
            <AlertDialogAction
              className="h-12 rounded-xl bg-destructive text-base text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!deleting) return;
                deleteCredential.mutate(deleting, {
                  onSuccess: () => toast.success("삭제했습니다."),
                  onError: (error) => toast.error(`삭제하지 못했습니다. ${error.message}`),
                });
                setDeleting(null);
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

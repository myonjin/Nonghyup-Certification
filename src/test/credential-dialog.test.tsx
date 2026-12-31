import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { kstTodayIso } from "@/lib/kst";

type Call = { table: string; rows?: unknown; options?: unknown; removed?: unknown };
const { calls, result } = vi.hoisted(() => ({
  calls: [] as Call[],
  result: { error: null as { message: string } | null },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "me" }, ready: true }) }));
vi.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    from: (table: string) => ({
      upsert: (rows: unknown, options: unknown) => {
        calls.push({ table, rows, options });
        return Promise.resolve(result);
      },
      delete: () => ({
        eq: () => ({
          in: (_column: string, removed: unknown) => {
            calls.push({ table, removed });
            return Promise.resolve({ error: null });
          },
        }),
      }),
    }),
  }),
}));

const KEEP = { onConflict: "user_id,cert_id", ignoreDuplicates: true };
const saved = (cert_id: string, acquired_on: string | null = null) => ({
  user_id: "me",
  cert_id,
  acquired_on,
});

function open(state: CredentialDialogState = { mode: "add" }, ownedIds: string[] = []) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(["me", "me", "credentials"], []);
  queryClient.setQueryData(["me", "me", "wishlist"], ["sqld", "cra"]);
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <CredentialDialog state={state} ownedIds={ownedIds} onClose={onClose} />
    </QueryClientProvider>,
  );
  return { onClose, queryClient };
}
// 줄이 70개 가까이라 역할로 찾으면 느리다. 이름표로 찾으면 체크박스가 바로 나온다
const pick = (name: string) => fireEvent.click(screen.getByLabelText(name));
const search = (value: string) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "자격 검색" }), { target: { value } });

beforeEach(() => {
  calls.length = 0;
  result.error = null;
});

describe("취득한 자격 등록", () => {
  it("창을 열어도 검색칸에 초점을 주지 않아 휴대폰 키보드가 올라오지 않는다", () => {
    open();
    expect(screen.getByRole("searchbox", { name: "자격 검색" })).not.toHaveFocus();
    expect(screen.getByRole("button", { name: "자격을 골라 주세요" })).toBeDisabled();
  });

  it("여러 개를 골라 한 번에 등록한다. 검색어를 바꿔도 고른 것이 남는다", async () => {
    const { onClose, queryClient } = open();
    pick("ADsP 0.5점");
    search("sql");
    expect(screen.queryByLabelText("ADsP 0.5점")).not.toBeInTheDocument();
    pick("SQLD 0.5점");
    fireEvent.click(screen.getByRole("button", { name: "2개 등록" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls).toEqual([
      { table: "user_credentials", rows: [saved("adsp"), saved("sqld")], options: KEEP },
      { table: "user_wishlist", removed: ["sqld"] },
    ]);
    expect(queryClient.getQueryData(["me", "me", "credentials"])).toEqual([
      { cert_id: "adsp", acquired_on: null },
      { cert_id: "sqld", acquired_on: null },
    ]);
    expect(queryClient.getQueryData(["me", "me", "wishlist"])).toEqual(["cra"]);
  });

  it("고른 자격을 아래에 모아 보여 주고, 거기서 바로 뺄 수 있다", () => {
    open();
    pick("ADsP 0.5점");
    pick("SQLD 0.5점");
    const chosen = screen.getByRole("list", { name: "고른 자격" });
    expect(within(chosen).getAllByRole("button")).toHaveLength(2);
    fireEvent.click(within(chosen).getByRole("button", { name: "ADsP 빼기" }));
    expect(screen.getByLabelText("ADsP 0.5점")).not.toBeChecked();
    expect(screen.getByRole("button", { name: "1개 등록" })).toBeEnabled();
  });

  it("어학은 합격일까지 적어야 하고, 날짜가 있는 것만 새로 쓴다", async () => {
    const { onClose } = open();
    pick("SQLD 0.5점");
    pick("TOEIC 800점 이상 1점");
    expect(screen.getByRole("button", { name: "합격일을 적어 주세요" })).toBeDisabled();
    const today = kstTodayIso();
    fireEvent.change(screen.getByLabelText("TOEIC 800점 이상 합격일"), {
      target: { value: today },
    });
    fireEvent.click(screen.getByRole("button", { name: "2개 등록" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls.slice(0, 2)).toEqual([
      { table: "user_credentials", rows: [saved("sqld")], options: KEEP },
      {
        table: "user_credentials",
        rows: [saved("toeic-800", today)],
        options: { ...KEEP, ignoreDuplicates: false },
      },
    ]);
  });

  it("검색칸에서 찾기를 누르면 키보드만 내리고 등록하지 않는다", () => {
    open();
    pick("SQLD 0.5점");
    const input = screen.getByRole("searchbox", { name: "자격 검색" });
    input.focus();
    // 브라우저는 막지 않으면 Enter로 폼을 보낸다
    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
    expect(input).not.toHaveFocus();
    expect(calls).toEqual([]);
  });

  it("목록을 밀어 올리면 키보드를 내려 가려진 줄까지 보이게 한다", () => {
    open();
    const input = screen.getByRole("searchbox", { name: "자격 검색" });
    input.focus();
    fireEvent.touchMove(screen.getByRole("list", { name: "전체 자격" }));
    expect(input).not.toHaveFocus();
  });

  it("이미 있는 자격은 목록에서 빼고, 실패하면 고른 것을 그대로 둔 채 알린다", async () => {
    result.error = { message: "permission denied" };
    const { onClose } = open({ mode: "add" }, ["adsp"]);
    expect(screen.queryByLabelText("ADsP 0.5점")).not.toBeInTheDocument();
    pick("SQLD 0.5점");
    fireEvent.click(screen.getByRole("button", { name: "1개 등록" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("등록하지 못했어요");
    expect(screen.getByLabelText("SQLD 0.5점")).toBeChecked();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("레벨표에서 고른 자격은 그 하나만 바로 등록한다", async () => {
    const { onClose } = open({ mode: "add", certId: "cra" });
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getByText("CRA(신용위험분석사)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "취득 등록" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls).toEqual([
      { table: "user_credentials", rows: [saved("cra")], options: KEEP },
      { table: "user_wishlist", removed: ["cra"] },
    ]);
  });
});

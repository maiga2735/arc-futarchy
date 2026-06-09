"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "question", type: "string" }, { name: "durationHours", type: "uint256" }], outputs: [] },
  { name: "bet", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }, { name: "yes", type: "bool" }], outputs: [] },
  { name: "resolve", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "outcomeYes", type: "bool" }], outputs: [] },
  { name: "claim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "decision", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bool" }] },
  { name: "getDecision", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "admin", type: "address" }, { name: "question", type: "string" }, { name: "yesPool", type: "uint256" }, { name: "noPool", type: "uint256" }, { name: "endTime", type: "uint256" }, { name: "resolved", type: "uint8" }, { name: "decisionYes", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "myBets", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "u", type: "address" }], outputs: [{ type: "uint256" }, { type: "uint256" }] },
  { name: "totalDecisions", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [amt, setAmt] = useState("5");
  const [form, setForm] = useState({ question: "", hours: "48" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalDecisions" });
  const { data: d, refetch: rD } = useReadContract({ address: ADDR, abi: ABI, functionName: "getDecision", args: [BigInt(viewId||"0")] });
  const { data: myBets, refetch: rB } = useReadContract({ address: ADDR, abi: ABI, functionName: "myBets", args: d && address ? [BigInt(viewId), address] : undefined, query: { enabled: !!d && !!address } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rD(); rB(); reset(); setForm({question:"",hours:"48"}); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isAdmin = address?.toLowerCase() === d?.admin.toLowerCase();
  const ended = d && Number(d.endTime)*1000 <= Date.now();
  const totalPool = d ? d.yesPool + d.noPool : 0n;
  const yesPct = totalPool > 0n && d ? Math.round(Number(d.yesPool*100n/totalPool)) : 50;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🔮</span><span className="font-bold text-lg">Arc Futarchy</span><span className="text-xs bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} decisions</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-cyan-400 to-blue-500 bg-clip-text text-transparent">Futarchy 🔮</h1><p className="text-gray-400 text-sm mt-1">Bet to decide — the bigger pool wins the policy</p></div>
        {busy && <div className="text-center text-sm text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["view","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-cyan-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="create"?"New Decision":"Bet"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Question</label><input value={form.question} onChange={e=>setForm(f=>({...f,question:e.target.value}))} placeholder="Should we ship feature X?" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Duration (hours)</label><input value={form.hours} onChange={e=>setForm(f=>({...f,hours:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" /></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.question,BigInt(form.hours||"1")]})} disabled={!isConnected||busy||!form.question} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Create Decision 🔮"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Decision ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" />
          {d && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><h3 className="font-bold text-lg flex-1 mr-2">{d.question}</h3><span className={`text-xs px-2 py-1 rounded-full font-semibold shrink-0 ${d.resolved>0?"bg-blue-500/20 text-blue-400":ended?"bg-yellow-500/20 text-yellow-400":"bg-cyan-500/20 text-cyan-400"}`}>{d.resolved>0?(d.resolved===1?"YES happened":"NO happened"):ended?"Awaiting":"Open"}</span></div>
            <div className="space-y-1"><div className="flex justify-between text-sm"><span className="text-green-400">YES {formatEther(d.yesPool)}</span><span className="text-red-400">NO {formatEther(d.noPool)}</span></div><div className="h-3 bg-gray-800 rounded-full overflow-hidden flex"><div className="h-full bg-green-500" style={{width:`${yesPct}%`}} /><div className="h-full bg-red-500" style={{width:`${100-yesPct}%`}} /></div><div className="text-xs text-gray-500 text-center">Market leans: {yesPct>=50?"YES":"NO"} ({yesPct}%)</div></div>
            {myBets && (myBets[0]>0n||myBets[1]>0n) && <div className="text-center text-xs text-cyan-400">Your bets: YES {formatEther(myBets[0])} · NO {formatEther(myBets[1])}</div>}
            {!ended && d.resolved===0 && <div className="space-y-2"><input value={amt} onChange={e=>setAmt(e.target.value)} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none" /><div className="flex gap-2"><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"bet",args:[BigInt(viewId),true],value:parseEther(amt||"0")})} disabled={!isConnected||busy} className="flex-1 py-2.5 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":"Bet YES"}</button><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"bet",args:[BigInt(viewId),false],value:parseEther(amt||"0")})} disabled={!isConnected||busy} className="flex-1 py-2.5 bg-red-500 text-white font-bold rounded-xl hover:bg-red-400 disabled:opacity-40">{busy?"...":"Bet NO"}</button></div></div>}
            {ended && d.resolved===0 && isAdmin && <div className="flex gap-2"><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"resolve",args:[BigInt(viewId),true]})} disabled={busy} className="flex-1 py-2.5 bg-gray-700 text-white rounded-xl text-sm">Report YES</button><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"resolve",args:[BigInt(viewId),false]})} disabled={busy} className="flex-1 py-2.5 bg-gray-700 text-white rounded-xl text-sm">Report NO</button></div>}
            {d.resolved>0 && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"claim",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-2.5 bg-cyan-500 text-black font-bold rounded-xl hover:bg-cyan-400 disabled:opacity-40">{busy?"...":"Claim Winnings"}</button>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}

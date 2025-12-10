// src/App.jsx
import React, { useEffect, useState, useCallback } from "react";
import { ethers } from "ethers";
import AuctionABI from "./AuctionABI.json";

const CONTRACT_ADDRESS =
  import.meta.env.VITE_REACT_APP_CONTRACT_ADDRESS ||
  process.env.REACT_APP_CONTRACT_ADDRESS ||
  "";

function Toast({ toast, onClose }) {
  if (!toast) return null;
  const cls = toast.type === "error" ? "toast error" : "toast";
  return (
    <div className={cls} role="status" aria-live="polite">
      <div
        style={{ display: "flex", justifyContent: "space-between", gap: 12 }}
      >
        <div>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{toast.title}</div>
          <div style={{ fontSize: 13, marginTop: 6 }}>{toast.message}</div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close toast"
          style={{
            background: "transparent",
            border: "none",
            cursor: "pointer",
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [account, setAccount] = useState(null);
  const [bidValue, setBidValue] = useState("");
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState({
    highestBid: "0",
    highestBidder: null,
    ended: false,
  });

  // small helper to show messages
  const showToast = useCallback(
    (title, message, type = "success", timeout = 5000) => {
      setToast({ title, message, type });
      if (timeout) setTimeout(() => setToast(null), timeout);
    },
    []
  );

  // initialize provider and ethereum listeners
  useEffect(() => {
    if (window.ethereum) {
      const p = new ethers.BrowserProvider(window.ethereum);
      setProvider(p);

      const handleAccounts = (accounts) => {
        if (accounts && accounts.length) {
          setAccount(accounts[0]);
          // try to re-init signer & contract for the new account
          p.getSigner()
            .then((s) => {
              setSigner(s);
              try {
                const c = new ethers.Contract(
                  CONTRACT_ADDRESS,
                  AuctionABI.abi || AuctionABI,
                  s
                );
                setContract(c);
              } catch (err) {
                console.debug("contract init failed after account change", err);
              }
            })
            .catch((err) => {
              console.debug("getSigner failed after account change", err);
            });
        } else {
          setAccount(null);
          setSigner(null);
          setContract(null);
        }
      };

      // attach listeners
      if (window.ethereum.on) {
        window.ethereum.on("accountsChanged", handleAccounts);
        window.ethereum.on("chainChanged", () => window.location.reload());
      }

      // cleanup
      return () => {
        if (window.ethereum.removeListener) {
          try {
            window.ethereum.removeListener("accountsChanged", handleAccounts);
          } catch (e) {}
        }
      };
    } else {
      showToast(
        "MetaMask not found",
        "Install MetaMask and refresh the page",
        "error",
        10000
      );
    }
  }, [showToast]);

  // fetch auction state — robust, returns boolean success
  const fetchState = useCallback(
    async (c = null) => {
      const theContract = c || contract;
      try {
        if (!CONTRACT_ADDRESS) {
          showToast(
            "Missing contract",
            "Set CONTRACT_ADDRESS before fetching state",
            "error",
            6000
          );
          return false;
        }

        // determine provider to use for read-only calls
        let readProvider = null;
        if (theContract && theContract.provider) {
          readProvider = theContract.provider;
        } else if (provider) {
          readProvider = provider;
        } else if (window.ethereum) {
          readProvider = new ethers.BrowserProvider(window.ethereum);
        } else {
          showToast(
            "No provider",
            "No Ethereum provider available to read state",
            "error",
            6000
          );
          return false;
        }

        // create or normalize readContract
        let readContract;
        if (theContract) {
          // if the existing contract's provider differs, connect to the readProvider
          try {
            readContract = theContract.connect
              ? theContract.connect(readProvider)
              : theContract;
          } catch (err) {
            // fallback: build a new read-only contract
            readContract = new ethers.Contract(
              CONTRACT_ADDRESS,
              AuctionABI.abi || AuctionABI,
              readProvider
            );
          }
        } else {
          readContract = new ethers.Contract(
            CONTRACT_ADDRESS,
            AuctionABI.abi || AuctionABI,
            readProvider
          );
        }

        // call view functions
        const ended = await readContract.ended();
        const hb = await readContract.highestBid();
        const hbAddr = await readContract.highestBidder();

        const formatted = ethers.formatEther(hb);
        setState({
          highestBid: formatted,
          highestBidder: hbAddr,
          ended,
        });

        showToast("State refreshed", `Highest bid: ${formatted} ETH`);
        console.debug("fetchState success", {
          ended,
          highestBid: hb.toString(),
          highestBidder: hbAddr,
        });
        return true;
      } catch (e) {
        console.error("fetchState error", e);
        let message =
          e?.reason ||
          e?.message ||
          (e && String(e)) ||
          "Failed to fetch state";
        showToast("Fetch failed", message, "error", 8000);
        return false;
      }
    },
    [contract, provider, showToast]
  );

  // periodic refresh
  useEffect(() => {
    // initial attempt to populate state
    fetchState();
  }, [fetchState]);

  // safer connect flow
  async function connect() {
    if (!window.ethereum)
      return showToast("MetaMask missing", "Please install MetaMask", "error");
    try {
      // modern permission request (some wallets may not support wallet_requestPermissions)
      try {
        await window.ethereum.request({
          method: "wallet_requestPermissions",
          params: [{ eth_accounts: {} }],
        });
      } catch (permErr) {
        // non-fatal: proceed to eth_requestAccounts fallback
        console.debug(
          "wallet_requestPermissions not supported or denied",
          permErr
        );
      }

      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      if (!accounts || !accounts.length) {
        showToast("No accounts", "No account returned by wallet", "error");
        return;
      }

      setAccount(accounts[0]);

      // ensure provider exists
      const p =
        provider ||
        (window.ethereum ? new ethers.BrowserProvider(window.ethereum) : null);
      if (!p) {
        showToast("No provider", "No provider available", "error");
        return;
      }
      setProvider(p);

      const s = await p.getSigner();
      setSigner(s);

      // init contract with signer for write operations
      try {
        const c = new ethers.Contract(
          CONTRACT_ADDRESS,
          AuctionABI.abi || AuctionABI,
          s
        );
        setContract(c);
      } catch (cErr) {
        console.error("contract init error", cErr);
        showToast("Contract init failed", String(cErr), "error", 7000);
      }

      showToast("Wallet connected", accounts[0]);
    } catch (err) {
      console.error("connect error", err);
      showToast(
        "Connection failed",
        (err && err.message) || "User denied",
        "error"
      );
    }
  }

  async function placeBid() {
    if (!contract)
      return showToast("Not connected", "Connect your wallet first", "error");
    if (!bidValue || Number(bidValue) <= 0)
      return showToast("Invalid bid", "Enter a positive ETH amount", "error");

    setLoading(true);
    try {
      const val = ethers.parseEther(String(bidValue));
      const tx = await contract.bid({ value: val });
      showToast("Transaction sent", `Tx: ${tx.hash}`);
      await tx.wait();
      showToast("Bid placed", `You bid ${bidValue} ETH`);
      setBidValue("");
      await fetchState(contract);
    } catch (err) {
      console.error("placeBid error", err);
      let message = err?.reason || err?.message || "Transaction failed";
      try {
        if (err?.error?.message) message = err.error.message;
      } catch (e) {}
      showToast("Bid failed", message, "error", 8000);
    } finally {
      setLoading(false);
    }
  }

  async function withdraw() {
    if (!contract)
      return showToast("Not connected", "Connect your wallet first", "error");
    setLoading(true);
    try {
      const tx = await contract.withdraw();
      showToast("Withdraw tx sent", tx.hash);
      await tx.wait();
      showToast("Withdrawn", "Check your wallet balance (confirm after gas)");
      await fetchState(contract);
    } catch (err) {
      console.error("withdraw error", err);
      let message = err?.reason || err?.message || "Withdraw failed";
      showToast("Withdraw failed", message, "error", 7000);
    } finally {
      setLoading(false);
    }
  }

  async function endAuction() {
    if (!contract)
      return showToast("Not connected", "Connect your wallet first", "error");
    setLoading(true);
    try {
      const tx = await contract.endAuction();
      showToast("Ending auction", tx.hash);
      await tx.wait();
      showToast("Auction ended", "Seller received funds (if any)");
      await fetchState(contract);
    } catch (err) {
      console.error("endAuction error", err);
      let message = err?.reason || err?.message || "End auction failed";
      showToast("End failed", message, "error", 7000);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container" style={{ paddingTop: 22, paddingBottom: 40 }}>
      <div className="card">
        <header className="header">
          <h1>Auction</h1>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="state-row" style={{ fontSize: 13 }}>
              Contract:{" "}
              <span
                className="muted"
                style={{
                  fontFamily: "monospace",
                  fontSize: 12,
                  display: "inline-block",
                  maxWidth: 280,
                  wordBreak: "break-all",
                }}
              >
                {CONTRACT_ADDRESS || "(not set)"}
              </span>
            </div>

            {!account ? (
              <button onClick={connect} className="btn">
                Connect MetaMask
              </button>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ fontSize: 13 }}>{account}</div>
                <button
                  onClick={() => {
                    window.ethereum.request({ method: "eth_requestAccounts" });
                  }}
                  className="btn secondary"
                >
                  Switch
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="grid">
          <section style={{ padding: 12 }}>
            <h2>Place a bid</h2>

            <div className="input-row" style={{ marginTop: 12 }}>
              <input
                value={bidValue}
                onChange={(e) => setBidValue(e.target.value)}
                placeholder="Bid in ETH"
                type="text"
              />
              <button onClick={placeBid} disabled={loading} className="btn">
                {loading ? "Working..." : "Place Bid"}
              </button>
            </div>

            <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
              <button onClick={withdraw} className="btn secondary">
                Withdraw Refunds
              </button>
              <button onClick={endAuction} className="btn secondary">
                End Auction (seller)
              </button>
            </div>

            <div style={{ marginTop: 16 }}>
              <h3>Auction state</h3>
              <div className="state-row" style={{ marginTop: 8 }}>
                <div>
                  Highest bid:{" "}
                  <span style={{ fontWeight: 600 }}>
                    {state.highestBid} ETH
                  </span>
                </div>
                <div style={{ marginTop: 6 }}>
                  Highest bidder:{" "}
                  <span
                    style={{ fontFamily: "monospace", wordBreak: "break-all" }}
                  >
                    {state.highestBidder}
                  </span>
                </div>
                <div style={{ marginTop: 6 }}>
                  Auction ended:{" "}
                  <span style={{ fontWeight: 600 }}>{String(state.ended)}</span>
                </div>
              </div>
            </div>
          </section>

          <aside className="aside">
            <h3>Help & Tips</h3>
            <ul style={{ marginTop: 8 }}>
              <li>Connect wallet before bidding</li>
              <li>Bids must exceed the current highest bid</li>
              <li>Withdraw your refund if you're outbid</li>
              <li>Click “Refresh State” to see the latest auction values</li>
            </ul>

            <div style={{ marginTop: 12 }}>
              <button onClick={() => fetchState()} className="btn secondary">
                Refresh State
              </button>
            </div>
          </aside>
        </main>

        <footer className="footer" style={{ marginTop: 16 }}>
          Built for Sepolia demo • Ensure MetaMask network = Sepolia
        </footer>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

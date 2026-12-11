"use client";

import { useState } from "react";
import { auth } from "../../lib/firebase";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";

export default function LoginPage() {
  const [user, setUser] = useState<any>(null);

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();

      const result = await signInWithPopup(auth, provider);

      setUser(result.user);

      alert("Login Successful!");
    } catch (error) {
      console.error(error);
      alert("Login Failed");
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "#111",
      }}
    >
      <div
        style={{
          width: "400px",
          padding: "30px",
          border: "1px solid #333",
          borderRadius: "12px",
          textAlign: "center",
          background: "#1a1a1a",
          color: "#fff",
        }}
      >
        <h1>Login to DocAI Hub</h1>

        <br />

        {!user ? (
          <button
            onClick={handleGoogleLogin}
            style={{
              padding: "12px 20px",
              cursor: "pointer",
              borderRadius: "8px",
              border: "none",
              fontSize: "16px",
            }}
          >
            Sign In With Google
          </button>
        ) : (
          <div>
            <img
              src={user.photoURL}
              alt="Profile"
              width={80}
              height={80}
              style={{
                borderRadius: "50%",
              }}
            />

            <h3>{user.displayName}</h3>

            <p>{user.email}</p>
          </div>
        )}
      </div>
    </main>
  );
}
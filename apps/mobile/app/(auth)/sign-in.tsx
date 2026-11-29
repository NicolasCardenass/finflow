import { loginSchema } from "@finflow/shared";
import { useRef, useState } from "react";
import { useAuth } from "@/auth/auth-context";
import { useAuthForm } from "@/auth/use-auth-form";
import { AuthScreen } from "@/components/auth-screen";
import { Button } from "@/components/button";
import { TextField, type TextFieldRef } from "@/components/text-field";

export default function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const passwordRef = useRef<TextFieldRef>(null);
  const { fieldErrors, error, submitting, handleSubmit } = useAuthForm(loginSchema, signIn);
  const submit = () => handleSubmit({ email, password });

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to your FinFlow account."
      error={error}
      footer={{ text: "New to FinFlow?", link: "Create an account", href: "/sign-up" }}
    >
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title="Sign in" onPress={submit} loading={submitting} />
    </AuthScreen>
  );
}

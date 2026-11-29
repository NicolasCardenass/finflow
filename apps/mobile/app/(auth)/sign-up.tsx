import { registerSchema } from "@finflow/shared";
import { useState } from "react";
import { useAuth } from "@/auth/auth-context";
import { useAuthForm } from "@/auth/use-auth-form";
import { AuthScreen } from "@/components/auth-screen";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";

export default function SignUp() {
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { fieldErrors, error, submitting, handleSubmit } = useAuthForm(registerSchema, signUp);
  const submit = () => handleSubmit({ name, email, password });

  return (
    <AuthScreen
      title="Create your account"
      subtitle="Start tracking your finances in a minute."
      error={error}
      footer={{ text: "Already have an account?", link: "Sign in", href: "/sign-in" }}
    >
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        error={fieldErrors.name}
        autoComplete="name"
        textContentType="name"
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        hint="At least 8 characters."
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
      />
      <Button title="Create account" onPress={submit} loading={submitting} />
    </AuthScreen>
  );
}

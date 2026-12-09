import { useState } from 'react'
import { fieldErrors } from '../api/client.js'
import { useToast } from '../hooks/useToast.js'

export default function AuthForm({ title, fields, initial = {}, notice, submitLabel, onSubmit, footer }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] || ''])))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      await onSubmit(values)
    } catch (e) {
      if (e.status === 429) toast.error('Too many attempts. Try again later.')
      else setErrors(e.errors?.length ? fieldErrors(e) : { form: e.message })
    }
    setBusy(false)
  }

  return (
    <main className="centered">
      <form className="auth-card" onSubmit={submit} noValidate>
        <img src="/favicon.svg" alt="" width="56" height="56" />
        <h1>{title}</h1>
        {notice && <p className="notice" role="status">{notice}</p>}
        {fields.map(({ name, label, options, ...props }) => (
          <label className="field" key={name}>
            <span>{label}</span>
            {options ? (
              <select
                {...props}
                name={name}
                value={values[name]}
                onChange={(e) => setValues({ ...values, [name]: e.target.value })}
                aria-invalid={Boolean(errors[name])}
                aria-describedby={errors[name] ? `${name}-error` : undefined}
              >
                {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            ) : (
              <input
                {...props}
                name={name}
                value={values[name]}
                onChange={(e) => setValues({ ...values, [name]: e.target.value })}
                aria-invalid={Boolean(errors[name])}
                aria-describedby={errors[name] ? `${name}-error` : undefined}
              />
            )}
            {errors[name] && <small id={`${name}-error`} className="field-error">{errors[name]}</small>}
          </label>
        ))}
        {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
        <button className="btn btn-block" disabled={busy}>{busy ? 'Please wait…' : submitLabel}</button>
        <p className="muted">{footer}</p>
      </form>
    </main>
  )
}

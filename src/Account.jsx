import React from 'react'
import {
  Bell,
  KeyRound,
  LogOut,
  MessageSquareWarning,
  PawPrint,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react'
import { needConnection } from './api'
import ExportData from './Export'
import Language from './Language'
import { ClaudeCost } from './later'

// `children` is the offer to put the site on the home screen, the first file of the site has to know it.
export default function Account({ api, me, claude, online, open, logout, children }) {
  const { user, demo } = me
  const button = (kind, Icon, text) => (
    <button className="secondary" onClick={() => open(kind)}>
      <Icon />
      {text}
    </button>
  )
  return (
    <div className="stack">
      {!online && !demo && <p>{needConnection}</p>}
      <p>
        @{user.username} · {user.admin ? 'Администратор' : demo ? 'Демо' : 'Участник'}
      </p>
      <Language />
      {user.admin && claude && <ClaudeCost api={api} open={open} />}
      {button('goals', Target, 'Мои цели')}
      {(demo || me.pushKey) && button('reminders', Bell, 'Напоминания')}
      {!demo && (
        <>
          {button('pet', PawPrint, 'Питомец')}
          {button('access', Users, 'Участники и доступ')}
          {user.admin && button('claude', Sparkles, claude ? 'Ключ Claude' : 'Подключить Claude')}
          {button('password', KeyRound, 'Сменить пароль')}
          <ExportData api={api} />
          {button('report', MessageSquareWarning, 'Сообщить о проблеме')}
          {user.admin &&
            button('faults', Wrench, me.problems ? `Неполадки · ${me.problems}` : 'Неполадки')}
        </>
      )}
      <button className="secondary" onClick={logout}>
        <LogOut />
        Выйти
      </button>
      {children}
      <a className="text-btn" href="#rules">
        <ShieldCheck />
        Правила и данные
      </a>
      {!demo && me.agreed === null && button('consent', ShieldCheck, 'Ответить на правила')}
      {!demo && (
        <button className="text-btn" onClick={() => open('leave')}>
          <Trash2 />
          Удалить дневник
        </button>
      )}
    </div>
  )
}

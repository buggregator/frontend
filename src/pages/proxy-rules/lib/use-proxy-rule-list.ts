import { proxyRulesOn, useProxyRulesApi, type ProxyRule, type ProxyRuleInput } from '@/entities/http-dump'
import { useRuleList } from '@/shared/lib/rules'
import { cleanProxyRule, toInput } from './proxy-rule'

export const useProxyRules = () =>
  useRuleList<ProxyRule, ProxyRuleInput>({ api: useProxyRulesApi(), toInput, clean: cleanProxyRule, on: proxyRulesOn })

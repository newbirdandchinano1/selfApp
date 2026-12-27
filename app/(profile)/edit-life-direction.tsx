import { Redirect } from 'expo-router';

/** 总方向已下线：旧深链改到道路工作台。 */
export default function EditLifeDirectionRedirect() {
  return <Redirect href="/life-road" />;
}

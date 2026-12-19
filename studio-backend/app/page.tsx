import {requireChatGPTUser} from './chatgpt-auth';import StudioApp from './studio';import HostingerStudio from './hostinger-studio';import {hostingerEnabled} from '../lib/hostinger-auth';
export const dynamic='force-dynamic';
export default async function Home(){await requireChatGPTUser('/');return hostingerEnabled()?<HostingerStudio/>:<StudioApp/>}

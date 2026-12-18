import {requireChatGPTUser} from './chatgpt-auth';import StudioApp from './studio';
export const dynamic='force-dynamic';
export default async function Home(){await requireChatGPTUser('/');return <StudioApp/>}

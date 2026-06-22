import { IDataProvider } from './provider.interface';
import { ApolloProvider } from './apollo/apollo.provider';

let activeProvider: IDataProvider | null = null;

export function getProvider(): IDataProvider {
  if (!activeProvider) {
    activeProvider = new ApolloProvider();
  }
  return activeProvider;
}
